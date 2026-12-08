import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { VariableExpense } from "../../domain/variable-expense.domain";
import type { CreateVariableExpenseRepositoryAttributes } from "./attributes/create-variable-expense.repository-attributes";
import type { UpdateVariableExpenseRepositoryAttributes } from "./attributes/update-variable-expense.repository-attributes";

/**
 * Persistence of the variable expenses (port). Every method is scoped by household; soft-deleted expenses are never
 * returned.
 */
export abstract class VariableExpenseRepository {
    public abstract create(
        attributes: CreateVariableExpenseRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<VariableExpense>;

    /** The expenses transferred to an account; `options.lock` locks them until the end of the transaction. */
    public abstract findAllByAccountId(
        householdId: EntityId,
        accountId: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<VariableExpense[]>;

    /** The household's variable expenses, by name. */
    public abstract findAllByHouseholdId(
        householdId: EntityId,
        options?: RepositoryOptions
    ): Promise<VariableExpense[]>;

    /** The row of the household, or `null`; `options.lock` locks it until the end of the transaction. */
    public abstract findById(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<VariableExpense | null>;

    /** Soft-deletes an expense. */
    public abstract softDelete(householdId: EntityId, id: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every variable expense of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateVariableExpenseRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
