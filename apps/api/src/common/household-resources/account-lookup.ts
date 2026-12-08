import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../persistence/repository-options";
import type { AccountReference } from "./household-resource-references";

/**
 * Reads the accounts of a household for the modules that refer to them (port, bound by the global
 * `HouseholdResourcesModule` of `modules/household`). Soft-deleted accounts are never returned.
 */
export abstract class AccountLookup {
    /**
     * The account of the household, or `null` (unknown, deleted, or of another household). A write referring to it
     * reads it with `RowLock.Share`, so a concurrent deletion waits for the write (and then sees it).
     */
    public abstract find(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<AccountReference | null>;

    /** The household's accounts, by name. */
    public abstract list(householdId: EntityId, options?: RepositoryOptions): Promise<AccountReference[]>;
}
