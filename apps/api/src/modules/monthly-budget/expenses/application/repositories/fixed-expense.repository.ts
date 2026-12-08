import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { FixedExpense } from "../../domain/fixed-expense.domain";
import type { CreateFixedExpenseRepositoryAttributes } from "./attributes/create-fixed-expense.repository-attributes";
import type { UpdateFixedExpenseRepositoryAttributes } from "./attributes/update-fixed-expense.repository-attributes";

/**
 * Persistence of the fixed expenses (port). Every method is scoped by household; soft-deleted expenses are never
 * returned.
 */
export abstract class FixedExpenseRepository {
    public abstract create(
        attributes: CreateFixedExpenseRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<FixedExpense>;

    /** The expenses transferred to an account; `options.lock` locks them until the end of the transaction. */
    public abstract findAllByAccountId(
        householdId: EntityId,
        accountId: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<FixedExpense[]>;

    /** The household's fixed expenses, by name. */
    public abstract findAllByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<FixedExpense[]>;

    /** The row of the household, or `null`; `options.lock` locks it until the end of the transaction. */
    public abstract findById(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<FixedExpense | null>;

    /** Soft-deletes an expense. */
    public abstract softDelete(householdId: EntityId, id: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every fixed expense of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateFixedExpenseRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
