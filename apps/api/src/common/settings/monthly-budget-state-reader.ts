import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

import type { RepositoryOptions } from "../persistence/repository-options";

/**
 * Reads everything the monthly budget rules need for one household (participants, accounts, incomes, expenses,
 * template), for the rounding impact preview of the settings module and the budget month generation (port). The
 * monthly budget module binds the adapter in its global `MonthlyBudgetStateModule`, so the settings module never
 * imports the monthly budget. Soft-deleted resources are left out; the template is the stored one, kept in step with
 * the resources (lines of deleted expenses, shares of deleted participants... dropped; new participants and incomes
 * with 0), without adding lines for expenses that have none (the validation reports them).
 */
export abstract class MonthlyBudgetStateReader {
    /** The state of the household; `options.transaction` reads it inside a transaction. */
    public abstract read(householdId: EntityId, options?: RepositoryOptions): Promise<MonthlyBudgetState>;
}
