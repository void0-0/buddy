import type { EntityId } from "@buddy/contracts";

import type { DatabaseTransactions } from "../transactions/database-transactions";
import type { HouseholdAccess, HouseholdContext } from "./household-context";

/**
 * Resolves the household of a household-scoped operation (port, bound by the households module). Every method throws
 * the domain errors of the household context: 409 `HOUSEHOLD_SETUP_REQUIRED` while no household exists, 404 for an
 * unknown household, 409 `HOUSEHOLD_ARCHIVED` for a write on an archived household.
 */
export abstract class HouseholdContextResolver {
    /** Throws `HOUSEHOLD_SETUP_REQUIRED` while no household exists. */
    public abstract assertSetupDone(): Promise<void>;

    /**
     * Share-locks the household row until the end of `transaction`, then checks it still accepts writes. Every write
     * use case of a household-scoped module calls it first in its transaction, so a concurrent archival or deletion
     * waits for the write (or the write sees the archived household and fails).
     */
    public abstract lockWritable(householdId: EntityId, transaction: DatabaseTransactions): Promise<void>;

    /** The household, checked for the access the operation needs. */
    public abstract resolve(householdId: EntityId, access: HouseholdAccess): Promise<HouseholdContext>;
}
