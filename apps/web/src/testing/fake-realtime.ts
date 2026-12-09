import type { Provider } from "@angular/core";
import type { RealtimeEntity } from "@buddy/contracts";
import { Subscription } from "rxjs";
import { vi } from "vitest";

import { RealtimeService } from "../app/core/realtime/realtime.service";
import type { RealtimeWatchOptions } from "../app/core/realtime/realtime.service";

/** A realtime service double: `emit` runs the reload of every page watching the entity. */
export interface FakeRealtime {
    emit(entity: RealtimeEntity): void;
    readonly watch: ReturnType<typeof vi.fn<(options: RealtimeWatchOptions) => Subscription>>;
}

export function createFakeRealtime(): FakeRealtime {
    const watchers: RealtimeWatchOptions[] = [];
    return {
        emit: (entity): void => {
            for (const watcher of watchers.filter((candidate) => candidate.entities.includes(entity))) {
                watcher.reload();
            }
        },
        watch: vi.fn<(options: RealtimeWatchOptions) => Subscription>((options) => {
            watchers.push(options);
            return new Subscription();
        })
    };
}

/** Provides a {@link FakeRealtime} in place of {@link RealtimeService}. */
export function provideFakeRealtime(fake: FakeRealtime): Provider {
    return { provide: RealtimeService, useValue: { watch: fake.watch } };
}
