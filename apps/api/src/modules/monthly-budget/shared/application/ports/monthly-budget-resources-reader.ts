import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

import type { RepositoryOptions } from "../../../../../common/persistence/repository-options";

/** The household's resources the monthly budget rules read: everything in its state but the template. */
export type MonthlyBudgetResources = Omit<MonthlyBudgetState, "template">;

/**
 * Reads the household's participants, accounts, incomes and expenses for the monthly budget rules (port, bound and
 * exported by the global `MonthlyBudgetStateModule`), so the template domain never imports the incomes or expenses
 * domains. Soft-deleted resources are left out; participants come by `sortOrder`, incomes by participant, then name.
 */
export abstract class MonthlyBudgetResourcesReader {
    /** The resources of the household; `options.transaction` reads them inside a transaction. */
    public abstract read(householdId: EntityId, options?: RepositoryOptions): Promise<MonthlyBudgetResources>;
}
