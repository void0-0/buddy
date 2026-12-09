import type { EntityId } from "@buddy/contracts";

import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";

/**
 * Locks the template of a household for a change, in a transaction the caller opened after locking the household
 * (port, bound and exported by the template module): the template row is read `FOR UPDATE` (created when missing, with
 * a line for each expense), so the rounding rewrite reads and rewrites the household's amounts while no other change of
 * the template runs.
 */
export abstract class TemplateWriteLock {
    public abstract lockForWrite(householdId: EntityId, transaction: DatabaseTransactions): Promise<void>;
}
