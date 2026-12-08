import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { Income } from "../../domain/income.domain";
import type { CreateIncomeRepositoryAttributes } from "./attributes/create-income.repository-attributes";
import type { UpdateIncomeRepositoryAttributes } from "./attributes/update-income.repository-attributes";

/** Persistence of the incomes (port). Every method is scoped by household; soft-deleted incomes are never returned. */
export abstract class IncomeRepository {
    public abstract create(attributes: CreateIncomeRepositoryAttributes, options?: RepositoryOptions): Promise<Income>;

    /** The household's incomes, by name. */
    public abstract findAllByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<Income[]>;

    /** The incomes of a participant; `options.lock` locks them until the end of the transaction. */
    public abstract findAllByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Income[]>;

    /** The row of the household, or `null`; `options.lock` locks it until the end of the transaction. */
    public abstract findById(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Income | null>;

    /** Soft-deletes an income. */
    public abstract softDelete(householdId: EntityId, id: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every income of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every income of a participant (the participant is being deleted). */
    public abstract softDeleteByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options?: RepositoryOptions
    ): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateIncomeRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
