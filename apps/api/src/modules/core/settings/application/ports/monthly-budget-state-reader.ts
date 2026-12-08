import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

/**
 * Reads everything the monthly budget rules need for one household (participants, accounts, incomes, expenses,
 * template), for the rounding impact preview (port). The monthly budget module provides the adapter once its
 * incomes, expenses and template exist; until then `EmptyMonthlyBudgetStateReader` stands in.
 */
export abstract class MonthlyBudgetStateReader {
    public abstract read(householdId: EntityId): Promise<MonthlyBudgetState>;
}
