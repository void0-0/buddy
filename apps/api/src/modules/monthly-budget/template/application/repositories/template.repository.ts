import type { ExpenseRef } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { Template } from "../../domain/template.domain";
import type { CreateTemplateLineRepositoryAttributes } from "./attributes/create-template-line.repository-attributes";
import type { CreateTemplateRepositoryAttributes } from "./attributes/create-template.repository-attributes";
import type { TemplateLineAmountsRepositoryAttributes } from "./attributes/template-line-amounts.repository-attributes";

/**
 * Persistence of the templates (port): the template of a household, its lines, shares and contributions. Every method
 * is scoped by household; soft-deleted rows are never returned.
 */
export abstract class TemplateRepository {
    /**
     * Creates the template of a household. Throws `ConcurrentUpdateException` when a concurrent request created it
     * first (one live template per household).
     */
    public abstract create(attributes: CreateTemplateRepositoryAttributes, options?: RepositoryOptions): Promise<void>;

    /** Adds lines to the template, with their shares and contributions. */
    public abstract createLines(
        householdId: EntityId,
        templateId: EntityId,
        lines: readonly CreateTemplateLineRepositoryAttributes[],
        options?: RepositoryOptions
    ): Promise<void>;

    /**
     * The template of the household with its lines, shares and contributions, or `null`; `options.lock` locks the
     * template row (and the rows read with it) until the end of the transaction.
     */
    public abstract findByHouseholdId(
        householdId: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Template | null>;

    /** Soft-deletes every template row of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes the contributions taken from these incomes; resolves the number of rows deleted. */
    public abstract softDeleteContributionsByIncomeIds(
        householdId: EntityId,
        incomeIds: readonly EntityId[],
        options?: RepositoryOptions
    ): Promise<number>;

    /**
     * Soft-deletes the contributions taken from one income, from paycheck occurrence `fromOccurrenceIndex` on (`0`
     * for all of them); resolves the number of rows deleted.
     */
    public abstract softDeleteIncomeContributions(
        householdId: EntityId,
        incomeId: EntityId,
        fromOccurrenceIndex: number,
        options?: RepositoryOptions
    ): Promise<number>;

    /** Soft-deletes the line of an expense with its shares and contributions; resolves whether it had one. */
    public abstract softDeleteLineByExpense(
        householdId: EntityId,
        expense: ExpenseRef,
        options?: RepositoryOptions
    ): Promise<boolean>;

    /** Soft-deletes the shares of a participant; resolves the number of rows deleted. */
    public abstract softDeleteSharesByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options?: RepositoryOptions
    ): Promise<number>;

    /**
     * Brings the stored shares and contributions of a line to the given ones: a row whose amount changes is updated in
     * place, a missing one is created (with the given id), and one no longer given is soft-deleted.
     */
    public abstract syncLineAmounts(
        householdId: EntityId,
        lineId: EntityId,
        amounts: TemplateLineAmountsRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;

    public abstract updateVersion(
        householdId: EntityId,
        id: EntityId,
        version: number,
        options?: RepositoryOptions
    ): Promise<void>;
}
