import { computed, signal } from "@angular/core";
import type { Provider } from "@angular/core";
import type { Household } from "@buddy/contracts";
import { vi } from "vitest";

import { HouseholdContextService } from "../app/core/households/household-context.service";

/** A household for specs. */
export const TEST_HOUSEHOLD: Household = {
    archivedAt: null,
    id: "0193f5a0-0000-7000-8000-0000000000a1",
    name: "Maple"
};

/** The household context of a spec: the current household is a signal the spec sets (archive it to go read-only). */
export interface FakeHouseholdContext {
    readonly current: ReturnType<typeof signal<Household | null>>;
    readonly delete: ReturnType<typeof vi.fn<(id: string) => Promise<void>>>;
    readonly households: ReturnType<typeof signal<readonly Household[]>>;
    readonly load: ReturnType<typeof vi.fn<() => Promise<void>>>;
    readonly select: ReturnType<typeof vi.fn<(id: string) => void>>;
    readonly unarchive: ReturnType<typeof vi.fn<(id: string) => Promise<void>>>;
}

export function createFakeHouseholdContext(household: Household | null = TEST_HOUSEHOLD): FakeHouseholdContext {
    return {
        current: signal<Household | null>(household),
        delete: vi.fn<(id: string) => Promise<void>>(async () => Promise.resolve()),
        households: signal<readonly Household[]>(household === null ? [] : [household]),
        load: vi.fn<() => Promise<void>>(async () => Promise.resolve()),
        select: vi.fn<(id: string) => void>(),
        unarchive: vi.fn<(id: string) => Promise<void>>(async () => Promise.resolve())
    };
}

/** Provides a {@link FakeHouseholdContext} in place of {@link HouseholdContextService}. */
export function provideFakeHouseholdContext(fake: FakeHouseholdContext): Provider {
    return {
        provide: HouseholdContextService,
        useValue: {
            activeHouseholds: computed(() => fake.households().filter((household) => household.archivedAt === null)),
            archivedHouseholds: computed(() => fake.households().filter((household) => household.archivedAt !== null)),
            current: fake.current.asReadonly(),
            delete: fake.delete,
            households: fake.households.asReadonly(),
            isReadOnly: computed(() => (fake.current()?.archivedAt ?? null) !== null),
            load: fake.load,
            loaded: signal(true).asReadonly(),
            select: fake.select,
            unarchive: fake.unarchive
        }
    };
}
