import { computed, inject, Service, signal } from "@angular/core";
import { Api, createHousehold, deleteHousehold, listHouseholds, unarchiveHousehold } from "@buddy/api-client";
import type { Household } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { BrowserStorage } from "../storage/browser-storage.service";
import { HouseholdNotifier } from "./household-notifier.service";

/** `localStorage` key of the current household id. */
export const CURRENT_HOUSEHOLD_STORAGE_KEY = "buddy.household.current";

/**
 * The households of the instance and the current one, which every household-scoped page works on. The current
 * household is persisted per browser; at startup, a stored household that is missing or archived gives way to the
 * first active one. Once chosen, the current household stays current when it is archived (here or elsewhere): it
 * becomes read-only ({@link isReadOnly}), which is also how an archived household is consulted on purpose. When it is
 * deleted elsewhere, the first active household takes over and a toast says so.
 */
@Service()
export class HouseholdContextService {
    private readonly api = inject(Api);
    private readonly storage = inject(BrowserStorage);
    private readonly notifier = inject(HouseholdNotifier);
    private readonly householdsState = signal<readonly Household[]>([]);
    private readonly currentIdState = signal<string | null>(null);
    private readonly loadedState = signal(false);
    /** Households deleted from this tab: losing the current one that way needs no "deleted elsewhere" toast. */
    private readonly deletedHere = new Set<string>();

    /** Every household, archived ones included, by name. */
    public readonly households = this.householdsState.asReadonly();

    /** The households of the main selector. */
    public readonly activeHouseholds = computed(() =>
        this.householdsState().filter((household) => household.archivedAt === null)
    );

    /** The archived households, consulted read-only. */
    public readonly archivedHouseholds = computed(() =>
        this.householdsState().filter((household) => household.archivedAt !== null)
    );

    /** The current household, or `null` before the first load or when no household exists. */
    public readonly current = computed(
        () => this.householdsState().find((household) => household.id === this.currentIdState()) ?? null
    );

    /** Whether the current household is archived: pages show it but disable every write. */
    public readonly isReadOnly = computed(() => (this.current()?.archivedAt ?? null) !== null);

    /** Whether the households were loaded once. */
    public readonly loaded = this.loadedState.asReadonly();

    /** Loads the households and settles the current one. */
    public async load(): Promise<void> {
        const households = await this.api.invoke(listHouseholds);
        const previousId = this.currentIdState();
        const currentId = this.resolveCurrentId(households);
        this.householdsState.set(households);
        this.loadedState.set(true);
        this.currentIdState.set(currentId);
        if (previousId !== null && currentId !== previousId && !this.deletedHere.has(previousId)) {
            this.notifier.notifyCurrentDeleted();
        }
    }

    /** Loads the households unless they already were. */
    public async ensureLoaded(): Promise<void> {
        if (!this.loadedState()) {
            await this.load();
        }
    }

    /** Makes a household current and remembers it. An unknown id is ignored. */
    public select(householdId: string): void {
        if (!this.householdsState().some((household) => household.id === householdId)) {
            return;
        }
        this.currentIdState.set(householdId);
        this.storage.write(CURRENT_HOUSEHOLD_STORAGE_KEY, householdId);
    }

    /** Creates a household, reloads the list and makes the new household current. */
    public async create(name: string): Promise<Household> {
        const household = await this.api.invoke(createHousehold, { body: { name } });
        await this.load();
        this.select(household.id);
        return household;
    }

    /**
     * Deletes a household from this tab, then reloads the households. When it was the current one, the first active
     * household takes over without the "deleted in another session" toast.
     */
    public async delete(householdId: string): Promise<void> {
        this.deletedHere.add(householdId);
        await this.api.invoke(deleteHousehold, { id: householdId });
        await this.load();
    }

    /** Makes an archived household active again, then reloads the households. */
    public async unarchive(householdId: string): Promise<void> {
        await this.api.invoke(unarchiveHousehold, { id: householdId });
        await this.load();
    }

    private resolveCurrentId(households: readonly Household[]): string | null {
        const selectedId = this.currentIdState() ?? this.storage.read(CURRENT_HOUSEHOLD_STORAGE_KEY);
        const selected = households.find((household) => household.id === selectedId);
        if (isDefined(selected) && (selected.archivedAt === null || selected.id === this.currentIdState())) {
            return selected.id;
        }
        return households.find((household) => household.archivedAt === null)?.id ?? null;
    }
}
