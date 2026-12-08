import type { EntityId, Month } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { BudgetMonth, BudgetMonthOverview } from "../../domain/budget-month.domain";
import type { CreateBudgetMonthPaycheckRepositoryAttributes } from "./attributes/create-budget-month-paycheck.repository-attributes";
import type { CreateBudgetMonthRepositoryAttributes } from "./attributes/create-budget-month.repository-attributes";
import type { UpdateBudgetMonthLineRepositoryAttributes } from "./attributes/update-budget-month-line.repository-attributes";
import type { UpdateBudgetMonthRepositoryAttributes } from "./attributes/update-budget-month.repository-attributes";

/**
 * Persistence of the budget months (port): a budget month, its paychecks and their lines. Every method is scoped by
 * household; soft-deleted rows are never returned.
 */
export abstract class BudgetMonthRepository {
    /**
     * Creates the budget month of a month, without paychecks. Throws `ConcurrentUpdateException` when a concurrent
     * request created it first (one live budget month per household and month).
     */
    public abstract create(
        attributes: CreateBudgetMonthRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;

    /** Stores the paychecks of a budget month, with their lines (unpaid). */
    public abstract createContent(
        householdId: EntityId,
        budgetMonthId: EntityId,
        paychecks: readonly CreateBudgetMonthPaycheckRepositoryAttributes[],
        options?: RepositoryOptions
    ): Promise<void>;

    /** The household's budget months, oldest first, each with whether its lines are paid. */
    public abstract findAllOverviews(
        householdId: EntityId,
        options?: RepositoryOptions
    ): Promise<BudgetMonthOverview[]>;

    /**
     * The budget month of a month with its paychecks (by `sortOrder`) and lines (by `sortOrder`), or `null`;
     * `options.lock` locks its rows until the end of the transaction.
     */
    public abstract findByMonth(
        householdId: EntityId,
        month: Month,
        options?: LockingRepositoryOptions
    ): Promise<BudgetMonth | null>;

    /** Soft-deletes every budget month of the household with its paychecks and lines (the household is deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes the paychecks and lines of a budget month, before it is generated again. */
    public abstract softDeleteContent(
        householdId: EntityId,
        budgetMonthId: EntityId,
        options?: RepositoryOptions
    ): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateBudgetMonthRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;

    public abstract updateLine(
        householdId: EntityId,
        lineId: EntityId,
        attributes: UpdateBudgetMonthLineRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
