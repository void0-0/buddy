import type { EntityId } from "@buddy/contracts";

/**
 * Lists the households that are not archived (port, bound by the global `HouseholdContextModule`), for the jobs that
 * work on every active household (the budget month generation) without importing the households module.
 */
export abstract class ActiveHouseholdsReader {
    /** The ids of the active (non-archived, non-deleted) households. */
    public abstract listActiveIds(): Promise<EntityId[]>;
}
