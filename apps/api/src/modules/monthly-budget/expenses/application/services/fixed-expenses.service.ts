import type { AmountRewrite } from "@buddy/budget-core";
import type { CreateFixedExpenseRequest, EntityId, RealtimeAction, UpdateFixedExpenseRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined, isPropertyDefined } from "@recursyve/nice-ts-utils";

import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { ExpenseSyncHooks } from "../../../shared/application/registries/expense-sync-hooks";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { FixedExpenseNotFoundException } from "../../domain/exceptions/fixed-expense-not-found.exception";
import type { FixedExpense } from "../../domain/fixed-expense.domain";
import { FixedExpenseRepository } from "../repositories/fixed-expense.repository";
import { ExpenseAccountsService } from "./expense-accounts.service";

/**
 * Use cases of the fixed expenses of a household. Every write locks the household first (`lockWritable`), refuses an
 * amount that is not a multiple of the monthly budget's rounding step (`AMOUNT_NOT_ROUNDED`, suggestion rounded up)
 * and an account the household does not have (`UNKNOWN_ACCOUNT`), and is pushed to the household room. Deleting a
 * household soft-deletes its fixed expenses. Creating or deleting an expense runs the {@link ExpenseSyncHooks} in the
 * same transaction (the template adds or removes its line).
 */
@Injectable()
export class FixedExpensesService implements OnModuleInit {
    constructor(
        private readonly fixedExpenseRepository: FixedExpenseRepository,
        private readonly expenseAccountsService: ExpenseAccountsService,
        private readonly roundingService: MonthlyBudgetRoundingService,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator,
        private readonly expenseSyncHooks: ExpenseSyncHooks,
        private readonly roundingAppliers: MonthlyBudgetRoundingAppliers
    ) {}

    /** Adds a fixed expense, transferred to an account of the household. */
    public async create(householdId: EntityId, request: CreateFixedExpenseRequest): Promise<FixedExpense> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            await this.roundingService.assertRounded(householdId, request.amountCents, "expense", transaction);
            await this.expenseAccountsService.assertAccount(householdId, request.accountId, transaction);
            const expense = await this.fixedExpenseRepository.create(
                {
                    accountId: request.accountId,
                    amountCents: request.amountCents,
                    dueDay: request.dueDay,
                    householdId,
                    id: this.idGenerator.generate(),
                    name: request.name
                },
                { transaction }
            );
            await this.expenseSyncHooks.expenseCreated(
                householdId,
                { expenseId: expense.id, expenseKind: "fixed" },
                transaction
            );
            this.publish("created", expense, transaction);
            return expense;
        });
    }

    /** Soft-deletes the fixed expense, with its template line. */
    public async delete(householdId: EntityId, id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const expense = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            await this.fixedExpenseRepository.softDelete(householdId, id, { transaction });
            await this.expenseSyncHooks.expenseDeleted(
                householdId,
                { expenseId: id, expenseKind: "fixed" },
                transaction
            );
            this.publish("deleted", expense, transaction);
        });
    }

    public async get(householdId: EntityId, id: EntityId): Promise<FixedExpense> {
        return this.findOrThrow(householdId, id);
    }

    /** The household's fixed expenses, by name. */
    public async list(householdId: EntityId): Promise<FixedExpense[]> {
        return this.fixedExpenseRepository.findAllByHouseholdId(householdId);
    }

    public onModuleInit(): void {
        this.roundingAppliers.register(async (householdId, rounding, transaction) =>
            this.applyRounding(householdId, rounding.fixedExpenses, transaction)
        );
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.fixedExpenseRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /**
     * Changes a fixed expense; only the given fields change. A new amount must follow the rounding rule, and a new
     * account must belong to the household.
     */
    public async update(
        householdId: EntityId,
        id: EntityId,
        request: UpdateFixedExpenseRequest
    ): Promise<FixedExpense> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const expense = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            if (isPropertyDefined(request, "amountCents")) {
                await this.roundingService.assertRounded(householdId, request.amountCents, "expense", transaction);
                expense.amountCents = request.amountCents;
            }
            if (isPropertyDefined(request, "accountId")) {
                await this.expenseAccountsService.assertAccount(householdId, request.accountId, transaction);
                expense.accountId = request.accountId;
            }
            expense.dueDay = request.dueDay ?? expense.dueDay;
            expense.name = request.name ?? expense.name;
            await this.fixedExpenseRepository.update(
                householdId,
                id,
                {
                    accountId: expense.accountId,
                    amountCents: expense.amountCents,
                    dueDay: expense.dueDay,
                    name: expense.name
                },
                { transaction }
            );
            this.publish("updated", expense, transaction);
            return expense;
        });
    }

    /**
     * Writes the new amounts of a rounding rewrite (registered with {@link MonthlyBudgetRoundingAppliers}), each
     * expense read `FOR UPDATE` and pushed as updated to the household room.
     */
    private async applyRounding(
        householdId: EntityId,
        rewrites: readonly AmountRewrite[],
        transaction: DatabaseTransactions
    ): Promise<void> {
        for (const rewrite of rewrites) {
            const expense = await this.fixedExpenseRepository.findById(householdId, rewrite.id, {
                lock: RowLock.Update,
                transaction
            });
            if (!isDefined(expense)) {
                continue;
            }
            expense.amountCents = rewrite.afterCents;
            await this.fixedExpenseRepository.update(
                householdId,
                rewrite.id,
                {
                    accountId: expense.accountId,
                    amountCents: expense.amountCents,
                    dueDay: expense.dueDay,
                    name: expense.name
                },
                { transaction }
            );
            this.publish("updated", expense, transaction);
        }
    }

    private async findOrThrow(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<FixedExpense> {
        const expense = await this.fixedExpenseRepository.findById(householdId, id, options);
        if (!isDefined(expense)) {
            throw new FixedExpenseNotFoundException();
        }
        return expense;
    }

    private publish(action: RealtimeAction, expense: FixedExpense, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "fixedExpense", householdId: expense.householdId, id: expense.id },
            transaction
        );
    }
}
