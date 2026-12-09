import { DestroyRef, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { REALTIME_EVENT_MESSAGE, REALTIME_JOIN_HOUSEHOLD_MESSAGE } from "@buddy/contracts";
import type { Household, RealtimeEvent } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HouseholdContextService } from "../households/household-context.service";
import { REALTIME_SOCKET_FACTORY } from "./realtime-socket";
import type { RealtimeSocket } from "./realtime-socket";
import { RealtimeSocketId } from "./realtime-socket-id.service";
import { JOIN_RETRY_BASE_MS, RealtimeService } from "./realtime.service";
import { RemoteUpdateNotifier } from "./remote-update-notifier.service";

const MAPLE: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000002", name: "Maple" };
const BIRCH: Household = { archivedAt: null, id: "0193f5a0-0000-7000-8000-000000000003", name: "Birch" };
const SOCKET_ID = "Ab3_x-9QzLmNoPqRsTuV";

type Acknowledge = (payload: { householdId: string }) => Promise<unknown>;

const joined: Acknowledge = async ({ householdId }) => Promise.resolve({ householdId, joined: true });

/** A socket.io client double: specs fire server-side events with `fire` and choose how joins are acknowledged. */
class FakeSocket implements RealtimeSocket {
    public acknowledge: Acknowledge = joined;
    public readonly connect = vi.fn<() => void>();
    public readonly disconnect = vi.fn<() => void>();
    public readonly emitWithAck = vi.fn<(event: string, payload: unknown) => Promise<unknown>>(
        async (_event, payload) => this.acknowledge(payload as { householdId: string })
    );

    private readonly listeners = new Map<string, ((payload: unknown) => void)[]>();

    public fire(event: string, payload?: unknown): void {
        for (const listener of this.listeners.get(event) ?? []) {
            listener(payload);
        }
    }

    public id(): string {
        return SOCKET_ID;
    }

    public on(event: string, listener: (payload: unknown) => void): void {
        this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    }
}

/** Lets the pending promises (join acknowledgements) settle and flushes the effects. */
async function settle(): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    TestBed.tick();
}

describe("the realtime service", () => {
    let socket: FakeSocket;
    let current: ReturnType<typeof signal<Household | null>>;
    let loadHouseholds: ReturnType<typeof vi.fn<() => Promise<void>>>;
    let notify: ReturnType<typeof vi.fn<() => void>>;
    let service: RealtimeService;

    beforeEach(() => {
        vi.useFakeTimers();
        socket = new FakeSocket();
        current = signal<Household | null>(MAPLE);
        loadHouseholds = vi.fn<() => Promise<void>>(async () => Promise.resolve());
        notify = vi.fn<() => void>();
        TestBed.configureTestingModule({
            providers: [
                { provide: REALTIME_SOCKET_FACTORY, useValue: () => socket },
                { provide: HouseholdContextService, useValue: { current, load: loadHouseholds } },
                { provide: RemoteUpdateNotifier, useValue: { notify } }
            ]
        });
        service = TestBed.inject(RealtimeService);
        service.connect();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("joins the room of the current household once connected, and shares its socket id", async () => {
        expect.hasAssertions();

        socket.fire("connect");
        await settle();

        expect(socket.connect).toHaveBeenCalledTimes(1);
        expect(service.connected()).toBe(true);
        expect(socket.emitWithAck).toHaveBeenCalledWith(REALTIME_JOIN_HOUSEHOLD_MESSAGE, { householdId: MAPLE.id });
        expect(service.joinedHouseholdId()).toBe(MAPLE.id);
        expect(TestBed.inject(RealtimeSocketId).id()).toBe(SOCKET_ID);
    });

    it("serializes joins and follows a household changed while a join was pending", async () => {
        expect.hasAssertions();

        let release: () => void = () => undefined;
        socket.acknowledge = async ({ householdId }) =>
            new Promise((resolve) => {
                release = (): void => {
                    resolve({ householdId, joined: true });
                };
            });
        socket.fire("connect");
        await settle();
        current.set(BIRCH);
        await settle();

        expect(socket.emitWithAck).toHaveBeenCalledTimes(1);

        socket.acknowledge = joined;
        release();
        await settle();

        expect(socket.emitWithAck).toHaveBeenLastCalledWith(REALTIME_JOIN_HOUSEHOLD_MESSAGE, { householdId: BIRCH.id });
        expect(service.joinedHouseholdId()).toBe(BIRCH.id);
    });

    it("retries a join the API could not check, with a growing delay", async () => {
        expect.hasAssertions();

        const failed = { issues: [{ code: "JOIN_FAILED", message: "down", path: ["householdId"] }], joined: false };
        socket.acknowledge = async () => Promise.resolve(failed);
        socket.fire("connect");
        await settle();
        await vi.advanceTimersByTimeAsync(JOIN_RETRY_BASE_MS);

        expect(socket.emitWithAck).toHaveBeenCalledTimes(2);

        socket.acknowledge = joined;
        await vi.advanceTimersByTimeAsync(JOIN_RETRY_BASE_MS * 2);

        expect(socket.emitWithAck).toHaveBeenCalledTimes(3);
        expect(service.joinedHouseholdId()).toBe(MAPLE.id);
    });

    it("emits valid events and drops invalid ones", () => {
        expect.hasAssertions();

        const received: RealtimeEvent[] = [];
        service.events$.subscribe((event) => received.push(event));
        socket.fire(REALTIME_EVENT_MESSAGE, { action: "updated", entity: "template", householdId: MAPLE.id, id: "t" });
        socket.fire(REALTIME_EVENT_MESSAGE, { action: "moved", entity: "template", id: "t" });
        socket.fire(REALTIME_EVENT_MESSAGE, "not an event");

        expect(received).toStrictEqual([{ action: "updated", entity: "template", householdId: MAPLE.id, id: "t" }]);
    });

    it("reloads the households on a household event", () => {
        expect.hasAssertions();

        socket.fire(REALTIME_EVENT_MESSAGE, { action: "created", entity: "household", id: BIRCH.id });

        expect(loadHouseholds).toHaveBeenCalledTimes(1);
    });

    it("asks for a full reload only once the room is joined again after a reconnection", async () => {
        expect.hasAssertions();

        const reconnections = vi.fn<() => void>();
        service.reconnected$.subscribe(reconnections);
        socket.fire("connect");
        await settle();
        socket.fire("disconnect");

        expect(service.connected()).toBe(false);

        socket.acknowledge = async () => Promise.reject(new Error("timeout"));
        socket.fire("connect");
        await settle();

        expect(reconnections).not.toHaveBeenCalled();

        socket.acknowledge = joined;
        await vi.advanceTimersByTimeAsync(JOIN_RETRY_BASE_MS);

        expect(reconnections).toHaveBeenCalledTimes(1);
        expect(loadHouseholds).toHaveBeenCalledTimes(1);
    });

    it("reloads a watching page and toasts only the changes made by other tabs", async () => {
        expect.hasAssertions();

        socket.fire("connect");
        await settle();
        const reload = vi.fn<() => void>();
        service.watch({ destroyRef: TestBed.inject(DestroyRef), entities: ["participant"], reload });
        const base = { action: "updated", entity: "participant", householdId: MAPLE.id } as const;
        socket.fire(REALTIME_EVENT_MESSAGE, { ...base, id: "mine", originSocketId: SOCKET_ID });
        socket.fire(REALTIME_EVENT_MESSAGE, { ...base, id: "theirs", originSocketId: "Zz9_other-socket-idXY" });
        socket.fire(REALTIME_EVENT_MESSAGE, { ...base, entity: "account", id: "other" });
        socket.fire(REALTIME_EVENT_MESSAGE, { ...base, householdId: BIRCH.id, id: "another-household" });

        expect(reload).toHaveBeenCalledTimes(2);
        expect(notify).toHaveBeenCalledTimes(1);
    });

    it("reloads a silent watch without the toast", async () => {
        expect.hasAssertions();

        socket.fire("connect");
        await settle();
        const reload = vi.fn<() => void>();
        service.watch({ destroyRef: TestBed.inject(DestroyRef), entities: ["template"], reload, silent: true });
        socket.fire(REALTIME_EVENT_MESSAGE, {
            action: "updated",
            entity: "template",
            householdId: MAPLE.id,
            id: "theirs",
            originSocketId: "Zz9_other-socket-idXY"
        });

        expect(reload).toHaveBeenCalledTimes(1);
        expect(notify).not.toHaveBeenCalled();
    });
});
