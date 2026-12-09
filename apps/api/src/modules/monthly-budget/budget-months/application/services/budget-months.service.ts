import {
    budgetMonthStatus,
    canGenerateMonth,
    canRegenerate,
    checkLinePaidChange,
    checkRegeneration,
    defaultBudgetMonth,
    generateBudgetMonth,
    shouldArchive
} from "@buddy/budget-core";
import type { GeneratedBudgetMonthPaycheck } from "@buddy/budget-core";
import type { EntityId, Month, RealtimeAction, UpdateBudgetMonthLineRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { Clock } from "../../../../../common/clock/clock";
import type { ClockDate } from "../../../../../common/clock/clock";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { transformToDomain } from "../../../../../common/persistence/transform-to-domain";
import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { budgetMonthLifecycleState, budgetMonthLines, toLifecycleState } from "../../domain/budget-month-lifecycle";
import { BudgetMonthList, BudgetMonthSummary, BudgetMonthView } from "../../domain/budget-month-views.domain";
import { BudgetMonth, BudgetMonthLine, BudgetMonthPaycheck } from "../../domain/budget-month.domain";
import { BudgetMonthLifecycleException } from "../../domain/exceptions/budget-month-lifecycle.exception";
import { BudgetMonthLineNotFoundException } from "../../domain/exceptions/budget-month-line-not-found.exception";
import { BudgetMonthNotFoundException } from "../../domain/exceptions/budget-month-not-found.exception";
import { BudgetMonthTooFarException } from "../../domain/exceptions/budget-month-too-far.exception";
import { TemplateInvalidException } from "../../domain/exceptions/template-invalid.exception";
import type { CreateBudgetMonthPaycheckRepositoryAttributes } from "../repositories/attributes/create-budget-month-paycheck.repository-attributes";
import { BudgetMonthRepository } from "../repositories/budget-month.repository";

/**
 * Use cases of the budget months of a household: list and read them (with their state on today, from the `Clock`),
 * generate one from the template (again while no line is paid), tick their lines, and archive the past months whose
 * lines are all paid. Every write locks the household first (`lockWritable`), then the budget month `FOR UPDATE`, and
 * is pushed to the household room after the commit. Deleting a household soft-deletes its budget months.
 */
@Injectable()
export class BudgetMonthsService implements OnModuleInit {
    constructor(
        private readonly budgetMonthRepository: BudgetMonthRepository,
        private readonly stateReader: MonthlyBudgetStateReader,
        private readonly roundingService: MonthlyBudgetRoundingService,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator,
        private readonly clock: Clock
    ) {}

    /**
     * Stores `archivedAt` on the past budget months of the household whose lines are all paid (their state is already
     * `archived`: this only records it). Resolves the archived months.
     */
    public async archiveCompleted(householdId: EntityId): Promise<Month[]> {
        const today = this.today();
        const overviews = await this.budgetMonthRepository.findAllOverviews(householdId);
        const archived: Month[] = [];
        for (const overview of overviews.filter((candidate) => shouldArchive(toLifecycleState(candidate), today))) {
            const done = await this.transactionsFactory.spawn(async (transaction) => {
                await this.householdContextResolver.lockWritable(householdId, transaction);
                const budgetMonth = await this.budgetMonthRepository.findByMonth(householdId, overview.month, {
                    lock: RowLock.Update,
                    transaction
                });
                if (!isDefined(budgetMonth) || !shouldArchive(budgetMonthLifecycleState(budgetMonth), today)) {
                    return false;
                }
                await this.budgetMonthRepository.update(
                    householdId,
                    budgetMonth.id,
                    { archivedAt: this.clock.now() },
                    { transaction }
                );
                this.publishBudgetMonth("updated", budgetMonth, transaction);
                return true;
            });
            if (done) {
                archived.push(overview.month);
            }
        }
        return archived;
    }

    /**
     * Generates the budget month of `month` from the template, or generates it again: its paychecks and lines are
     * replaced (the old ones soft-deleted), as long as it is not archived (`BUDGET_MONTH_ARCHIVED`) and no line is
     * paid (`BUDGET_MONTH_HAS_PAID_LINES`). The template must be valid (`TEMPLATE_INVALID`, with its errors). Only a past
     * month, the current month or the next month can be generated (`BUDGET_MONTH_TOO_FAR`).
     */
    public async generate(householdId: EntityId, month: Month): Promise<BudgetMonthView> {
        if (!canGenerateMonth(month, this.today())) {
            throw new BudgetMonthTooFarException();
        }
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const existing = await this.budgetMonthRepository.findByMonth(householdId, month, {
                lock: RowLock.Update,
                transaction
            });
            if (isDefined(existing)) {
                const check = checkRegeneration(budgetMonthLifecycleState(existing), this.today());
                if (!check.ok) {
                    throw new BudgetMonthLifecycleException(check.code);
                }
            }
            return this.view(await this.store(householdId, month, existing, transaction));
        });
    }

    /**
     * Generates the budget month of `month` unless it exists (the daily job). Resolves whether it generated it; throws
     * `TemplateInvalidException` while the template is invalid.
     */
    public async generateIfMissing(householdId: EntityId, month: Month): Promise<boolean> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const existing = await this.budgetMonthRepository.findByMonth(householdId, month, {
                lock: RowLock.Update,
                transaction
            });
            if (isDefined(existing)) {
                return false;
            }
            await this.store(householdId, month, null, transaction);
            return true;
        });
    }

    /** The budget month of `month`, with its state on today. */
    public async get(householdId: EntityId, month: Month): Promise<BudgetMonthView> {
        return this.view(await this.findOrThrow(householdId, month));
    }

    /** The household's budget months, oldest first, and the one the Months page shows by default. */
    public async list(householdId: EntityId): Promise<BudgetMonthList> {
        const today = this.today();
        const overviews = await this.budgetMonthRepository.findAllOverviews(householdId);
        const months = overviews.map((overview) =>
            transformToDomain(BudgetMonthSummary, {
                archivedAt: overview.archivedAt,
                generatedAt: overview.generatedAt,
                id: overview.id,
                lineCount: overview.lines.length,
                month: overview.month,
                paidLineCount: overview.lines.filter((line) => line.paid).length,
                status: budgetMonthStatus(toLifecycleState(overview), today)
            })
        );
        return transformToDomain(BudgetMonthList, { defaultMonth: defaultBudgetMonth(months, today) ?? null, months });
    }

    public onModuleInit(): void {
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.budgetMonthRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /**
     * Ticks or unticks a line; a line already in the requested state changes nothing (answered as is, archived month
     * included). An archived budget month is otherwise read-only (`BUDGET_MONTH_ARCHIVED`). Ticking the last unpaid
     * line of a late month archives it in the same transaction, and requires `confirmArchive: true`
     * (`BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED` otherwise). A current month is never archived before its end.
     */
    public async updateLine(
        householdId: EntityId,
        month: Month,
        lineId: EntityId,
        request: UpdateBudgetMonthLineRequest
    ): Promise<BudgetMonthView> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const budgetMonth = await this.findOrThrow(householdId, month, { lock: RowLock.Update, transaction });
            const line = budgetMonthLines(budgetMonth).find((candidate) => candidate.id === lineId);
            if (!isDefined(line)) {
                throw new BudgetMonthLineNotFoundException();
            }
            if (line.paid === request.paid) {
                // Already in the requested state (a repeated request): nothing to change, even in an archived month.
                return this.view(budgetMonth);
            }

            const check = checkLinePaidChange(
                budgetMonthLifecycleState(budgetMonth),
                { ...request, lineId },
                this.today()
            );
            if (!check.ok) {
                throw new BudgetMonthLifecycleException(check.code);
            }

            const now = this.clock.now();
            line.paid = request.paid;
            line.paidAt = request.paid ? now : null;
            await this.budgetMonthRepository.updateLine(
                householdId,
                line.id,
                { paid: line.paid, paidAt: line.paidAt },
                { transaction }
            );
            this.realtimeEventPublisher.publish(
                { action: "updated", entity: "budgetMonthLine", householdId, id: line.id },
                transaction
            );
            if (check.archive) {
                budgetMonth.archivedAt = now;
                await this.budgetMonthRepository.update(
                    householdId,
                    budgetMonth.id,
                    { archivedAt: now },
                    { transaction }
                );
                this.publishBudgetMonth("updated", budgetMonth, transaction);
            }
            return this.view(budgetMonth);
        });
    }

    private async findOrThrow(
        householdId: EntityId,
        month: Month,
        options?: LockingRepositoryOptions
    ): Promise<BudgetMonth> {
        const budgetMonth = await this.budgetMonthRepository.findByMonth(householdId, month, options);
        if (!isDefined(budgetMonth)) {
            throw new BudgetMonthNotFoundException();
        }
        return budgetMonth;
    }

    private publishBudgetMonth(
        action: RealtimeAction,
        budgetMonth: BudgetMonth,
        transaction: DatabaseTransactions
    ): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "budgetMonth", householdId: budgetMonth.householdId, id: budgetMonth.id },
            transaction
        );
    }

    /**
     * Generates `month` from the template, in the transaction, and stores it: a new budget month, or the paychecks and
     * lines of `existing` replaced (the old ones soft-deleted, `generatedAt` updated).
     */
    private async store(
        householdId: EntityId,
        month: Month,
        existing: BudgetMonth | null,
        transaction: DatabaseTransactions
    ): Promise<BudgetMonth> {
        const state = await this.stateReader.read(householdId, { transaction });
        const result = generateBudgetMonth(
            state,
            month,
            await this.roundingService.effectiveRounding(householdId, { lock: RowLock.Share, transaction })
        );
        if (!result.ok) {
            throw new TemplateInvalidException(result.errors);
        }

        const generatedAt = this.clock.now();
        const paychecks = result.budgetMonth.paychecks.map((paycheck) => this.toPaycheckAttributes(paycheck));
        let id: EntityId;
        if (isDefined(existing)) {
            id = existing.id;
            await this.budgetMonthRepository.softDeleteContent(householdId, id, { transaction });
            await this.budgetMonthRepository.update(householdId, id, { generatedAt }, { transaction });
        } else {
            id = this.idGenerator.generate();
            await this.budgetMonthRepository.create({ generatedAt, householdId, id, month }, { transaction });
        }
        await this.budgetMonthRepository.createContent(householdId, id, paychecks, { transaction });

        const budgetMonth = transformToDomain(BudgetMonth, {
            archivedAt: null,
            generatedAt,
            householdId,
            id,
            month,
            paychecks: paychecks.map((paycheck) =>
                transformToDomain(BudgetMonthPaycheck, {
                    ...paycheck,
                    lines: paycheck.lines.map((line) =>
                        transformToDomain(BudgetMonthLine, { ...line, paid: false, paidAt: null })
                    )
                })
            )
        });
        this.publishBudgetMonth(isDefined(existing) ? "updated" : "created", budgetMonth, transaction);
        return budgetMonth;
    }

    /** Today, in the configured time zone. */
    private today(): ClockDate {
        return this.clock.today();
    }

    private toPaycheckAttributes(
        paycheck: GeneratedBudgetMonthPaycheck
    ): CreateBudgetMonthPaycheckRepositoryAttributes {
        return {
            amountCents: paycheck.amountCents,
            date: paycheck.date,
            id: this.idGenerator.generate(),
            incomeName: paycheck.incomeName,
            isSurplus: paycheck.isSurplus,
            lines: paycheck.lines.map((line) => ({
                accountName: line.accountName,
                amountCents: line.amountCents,
                dueDate: line.dueDate,
                expenseName: line.expenseName,
                id: this.idGenerator.generate(),
                sortOrder: line.sortOrder
            })),
            participantName: paycheck.participantName,
            sortOrder: paycheck.sortOrder
        };
    }

    private view(budgetMonth: BudgetMonth): BudgetMonthView {
        const today = this.today();
        const state = budgetMonthLifecycleState(budgetMonth);
        return transformToDomain(BudgetMonthView, {
            budgetMonth,
            canRegenerate: canRegenerate(state, today),
            status: budgetMonthStatus(state, today)
        });
    }
}
