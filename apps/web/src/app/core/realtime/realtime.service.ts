import type { DestroyRef } from "@angular/core";
import { effect, inject, Service, signal, untracked } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
    REALTIME_EVENT_MESSAGE,
    REALTIME_JOIN_HOUSEHOLD_MESSAGE,
    realtimeEventSchema,
    realtimeJoinHouseholdResponseSchema
} from "@buddy/contracts";
import type { RealtimeEntity, RealtimeEvent } from "@buddy/contracts";
import { type } from "arktype";
import { merge, Subject } from "rxjs";
import type { Observable, Subscription } from "rxjs";
import { filter, map } from "rxjs/operators";

import { HouseholdContextService } from "../households/household-context.service";
import { REALTIME_SOCKET_FACTORY } from "./realtime-socket";
import type { RealtimeSocket } from "./realtime-socket";
import { RealtimeSocketId } from "./realtime-socket-id.service";
import { RemoteUpdateNotifier } from "./remote-update-notifier.service";

/** First delay before retrying a failed join, in milliseconds; it doubles on each failure. */
export const JOIN_RETRY_BASE_MS = 1000;

/** Longest delay between two join attempts, in milliseconds. */
export const JOIN_RETRY_MAX_MS = 30_000;

/** Issue code of a join the API could not check (database unavailable...): worth retrying. */
const JOIN_FAILED = "JOIN_FAILED";

/** What {@link RealtimeService.watch} reacts to. */
export interface RealtimeWatchOptions {
    /** The page's destroy hook: the watch stops with the page. */
    readonly destroyRef: DestroyRef;
    /** The entities the page shows. */
    readonly entities: readonly RealtimeEntity[];
    /** Reloads what the page shows. */
    readonly reload: () => unknown;
    /**
     * Reloads without the "updated by another session" toast: for what runs in the background (global banners,
     * settings caches), so the toast only shows on the screen being looked at.
     */
    readonly silent?: boolean;
}

/** How a join attempt ended. */
type JoinOutcome = "joined" | "refused" | "retry";

/**
 * Pushes the API's changes to the open pages over socket.io (`/api/ws`). It follows the room of the current household:
 * joins are serialized, run again whenever the household changes or the connection comes back, and retried with a
 * backoff while the API cannot check the household. Every incoming event is validated with the contracts schema (an
 * invalid one is dropped); household events reload the households. After a reconnection, once the room is joined
 * again, {@link reconnected$} tells the pages to reload everything, since events may have been missed.
 */
@Service()
export class RealtimeService {
    private readonly households = inject(HouseholdContextService);
    private readonly notifier = inject(RemoteUpdateNotifier);
    private readonly socketFactory = inject(REALTIME_SOCKET_FACTORY);
    private readonly socketId = inject(RealtimeSocketId);
    private readonly eventsSubject = new Subject<RealtimeEvent>();
    private readonly reconnectedSubject = new Subject<void>();
    private readonly connectedState = signal(false);
    private readonly joinedHouseholdState = signal<string | null>(null);
    private socket: RealtimeSocket | null = null;
    private hasConnectedBefore = false;
    private reconnectPending = false;
    private joins: Promise<void> = Promise.resolve();

    /** Every valid event received. */
    public readonly events$: Observable<RealtimeEvent> = this.eventsSubject.asObservable();

    /** Emits once the room is joined again after a reconnection: everything shown must be reloaded. */
    public readonly reconnected$: Observable<void> = this.reconnectedSubject.asObservable();

    /** Whether the socket is connected. */
    public readonly connected = this.connectedState.asReadonly();

    /** The household whose room the socket follows, once the API acknowledged it. */
    public readonly joinedHouseholdId = this.joinedHouseholdState.asReadonly();

    constructor() {
        effect(() => {
            const householdId = this.households.current()?.id;
            if (this.connectedState() && householdId !== undefined) {
                untracked(() => {
                    this.requestJoin();
                });
            }
        });
    }

    /** Opens the connection (once). */
    public connect(): void {
        if (this.socket !== null) {
            return;
        }
        const socket = this.socketFactory();
        this.socket = socket;
        socket.on("connect", () => {
            this.onConnect(socket);
        });
        socket.on("disconnect", () => {
            this.connectedState.set(false);
            this.joinedHouseholdState.set(null);
            this.socketId.set(undefined);
        });
        socket.on(REALTIME_EVENT_MESSAGE, (payload) => {
            this.onEvent(payload);
        });
        socket.connect();
    }

    /** The events about some entities, for the current household (or app-wide). */
    public eventsFor(entities: readonly RealtimeEntity[]): Observable<RealtimeEvent> {
        return this.events$.pipe(
            filter(
                (event) =>
                    entities.includes(event.entity) &&
                    (event.householdId === undefined || event.householdId === this.households.current()?.id)
            )
        );
    }

    /**
     * Keeps a page in step: reloads it on every event about its entities and after a reconnection, and shows the
     * discreet "updated by another session" toast for a change another tab made (events carry the socket of the tab
     * whose request caused them), unless the watch is `silent`.
     */
    public watch(options: RealtimeWatchOptions): Subscription {
        const changes = this.eventsFor(options.entities).pipe(map((event) => !this.isOwnChange(event)));
        const reconnections = this.reconnected$.pipe(map(() => false));
        return merge(changes, reconnections)
            .pipe(takeUntilDestroyed(options.destroyRef))
            .subscribe((remote) => {
                options.reload();
                if (remote && options.silent !== true) {
                    this.notifier.notify();
                }
            });
    }

    private onConnect(socket: RealtimeSocket): void {
        this.socketId.set(socket.id());
        // Rooms do not survive a reconnection: the join effect runs again once connected.
        this.joinedHouseholdState.set(null);
        this.connectedState.set(true);
        if (this.hasConnectedBefore) {
            this.reconnectPending = true;
            void this.households.load().catch(() => undefined);
            if (this.households.current() === null) {
                this.emitReconnected();
            }
        }
        this.hasConnectedBefore = true;
    }

    private onEvent(payload: unknown): void {
        const event = realtimeEventSchema(payload);
        if (event instanceof type.errors) {
            return;
        }
        if (event.entity === "household") {
            void this.households.load().catch(() => undefined);
        }
        this.eventsSubject.next(event);
    }

    /** Queues a join of the current household after the pending ones. */
    private requestJoin(): void {
        this.joins = this.joins.then(async () => this.joinCurrentHousehold());
    }

    private async joinCurrentHousehold(): Promise<void> {
        let failures = 0;
        for (;;) {
            const householdId = this.households.current()?.id;
            if (!this.connectedState() || householdId === undefined || householdId === this.joinedHouseholdState()) {
                return;
            }
            const outcome = await this.join(householdId);
            if (outcome === "refused") {
                return;
            }
            if (outcome === "retry") {
                await this.wait(Math.min(JOIN_RETRY_BASE_MS * 2 ** failures, JOIN_RETRY_MAX_MS));
                failures += 1;
            }
            // After a successful join, loop once more: the current household may have changed meanwhile.
        }
    }

    private async join(householdId: string): Promise<JoinOutcome> {
        const socket = this.socket;
        if (socket === null) {
            return "refused";
        }
        let acknowledgement: unknown;
        try {
            acknowledgement = await socket.emitWithAck(REALTIME_JOIN_HOUSEHOLD_MESSAGE, { householdId });
        } catch {
            return "retry";
        }
        const response = realtimeJoinHouseholdResponseSchema(acknowledgement);
        if (response instanceof type.errors) {
            return "refused";
        }
        if (!response.joined) {
            return response.issues.some((issue) => issue.code === JOIN_FAILED) ? "retry" : "refused";
        }
        this.joinedHouseholdState.set(response.householdId);
        this.emitReconnected();
        return "joined";
    }

    private emitReconnected(): void {
        if (this.reconnectPending) {
            this.reconnectPending = false;
            this.reconnectedSubject.next();
        }
    }

    private isOwnChange(event: RealtimeEvent): boolean {
        return event.originSocketId !== undefined && event.originSocketId === this.socketId.id();
    }

    private async wait(milliseconds: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, milliseconds);
        });
    }
}
