import { plannedPaycheckCount } from "@buddy/budget-core";
import type { ExpenseRef } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { ExpenseSyncHooks } from "../../../shared/application/registries/expense-sync-hooks";
import { IncomeChangeHooks } from "../../../shared/application/registries/income-change-hooks";
import type { IncomeChange } from "../../../shared/application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "../../../shared/application/registries/income-deletion-cascade";
import { TemplateRepository } from "../repositories/template.repository";
import { TemplateWriter } from "./template-writer.service";

/**
 * Keeps the stored template in step with the household's resources, inside the transaction that changes them
 * (registered at startup with the expense, income, participant and household registries):
 * - creating an expense creates its line (shares and contributions at 0), creating the template if needed;
 * - deleting an expense soft-deletes its line with its shares and contributions;
 * - deleting a participant soft-deletes their shares, deleting an income the contributions taken from it;
 * - moving an income to another participant soft-deletes its contributions (they funded the former participant's
 *   share), and a schedule with fewer planned paychecks (biweekly to monthly) soft-deletes the contributions of the
 *   paychecks it no longer plans, so switching back starts from 0;
 * - deleting the household soft-deletes the template and every row under it (no event).
 *
 * Each change increments the template `version` (once per transaction) and is pushed to the household room, so open editors reload it. A new
 * participant or income needs no row: the template is read in step with the resources, with a share or contribution of
 * 0 until amounts are saved. Changing an amount changes nothing here: the validation reports the imbalance.
 */
@Injectable()
export class TemplateSyncService implements OnModuleInit {
    constructor(
        private readonly templateRepository: TemplateRepository,
        private readonly templateWriter: TemplateWriter,
        private readonly expenseSyncHooks: ExpenseSyncHooks,
        private readonly incomeDeletionCascade: IncomeDeletionCascade,
        private readonly incomeChangeHooks: IncomeChangeHooks,
        private readonly participantDeletionCascade: ParticipantDeletionCascade,
        private readonly householdDeletionCascade: HouseholdDeletionCascade
    ) {}

    /** Gives a new expense its line: the template, created if needed, gets a line for every expense without one. */
    public async expenseCreated(householdId: EntityId, transaction: DatabaseTransactions): Promise<void> {
        await this.templateWriter.lockForWrite(householdId, transaction);
    }

    /** Soft-deletes the line of a deleted expense, with its shares and contributions. */
    public async expenseDeleted(
        householdId: EntityId,
        expense: ExpenseRef,
        transaction: DatabaseTransactions
    ): Promise<void> {
        await this.changeStored(householdId, transaction, async () =>
            this.templateRepository.softDeleteLineByExpense(householdId, expense, { transaction })
        );
    }

    /** Soft-deletes the contributions an income no longer funds after a change of its participant or schedule. */
    public async incomeChanged(
        householdId: EntityId,
        change: IncomeChange,
        transaction: DatabaseTransactions
    ): Promise<void> {
        let fromOccurrenceIndex = 0;
        if (change.next.participantId === change.previous.participantId) {
            fromOccurrenceIndex = plannedPaycheckCount(change.next.schedule);
            if (fromOccurrenceIndex >= plannedPaycheckCount(change.previous.schedule)) {
                return;
            }
        }
        await this.changeStored(
            householdId,
            transaction,
            async () =>
                (await this.templateRepository.softDeleteIncomeContributions(
                    householdId,
                    change.incomeId,
                    fromOccurrenceIndex,
                    { transaction }
                )) > 0
        );
    }

    /** Soft-deletes the contributions taken from deleted incomes. */
    public async incomesDeleted(
        householdId: EntityId,
        incomeIds: readonly EntityId[],
        transaction: DatabaseTransactions
    ): Promise<void> {
        await this.changeStored(
            householdId,
            transaction,
            async () =>
                (await this.templateRepository.softDeleteContributionsByIncomeIds(householdId, incomeIds, {
                    transaction
                })) > 0
        );
    }

    public onModuleInit(): void {
        this.expenseSyncHooks.onCreated(async (householdId, _expense, transaction) =>
            this.expenseCreated(householdId, transaction)
        );
        this.expenseSyncHooks.onDeleted(async (householdId, expense, transaction) =>
            this.expenseDeleted(householdId, expense, transaction)
        );
        this.incomeDeletionCascade.register(async (householdId, incomeIds, transaction) =>
            this.incomesDeleted(householdId, incomeIds, transaction)
        );
        this.incomeChangeHooks.register(async (householdId, change, transaction) =>
            this.incomeChanged(householdId, change, transaction)
        );
        this.participantDeletionCascade.register(async (householdId, participantId, transaction) =>
            this.participantDeleted(householdId, participantId, transaction)
        );
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.templateRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /** Soft-deletes the shares of a deleted participant. */
    public async participantDeleted(
        householdId: EntityId,
        participantId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        await this.changeStored(
            householdId,
            transaction,
            async () =>
                (await this.templateRepository.softDeleteSharesByParticipantId(householdId, participantId, {
                    transaction
                })) > 0
        );
    }

    /**
     * Runs a change of the stored template under its lock (`FOR UPDATE`), and records a new version when it changed
     * something. Without a template, there is nothing to change.
     */
    private async changeStored(
        householdId: EntityId,
        transaction: DatabaseTransactions,
        change: () => Promise<boolean>
    ): Promise<void> {
        const template = await this.templateRepository.findByHouseholdId(householdId, {
            lock: RowLock.Update,
            transaction
        });
        if (!isDefined(template)) {
            return;
        }
        if (await change()) {
            await this.templateWriter.saveVersion(template, transaction);
        }
    }
}
