import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

/**
 * Reads everything the monthly budget rules need for one household (participants, accounts, incomes, expenses,
 * template), for the rounding impact preview of the settings module (port). The monthly budget module binds the
 * adapter in its global `MonthlyBudgetStateModule`, so the settings module never imports the monthly budget.
 */
export abstract class MonthlyBudgetStateReader {
    public abstract read(householdId: EntityId): Promise<MonthlyBudgetState>;
}
