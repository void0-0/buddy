import type { AmountRewrite } from "@buddy/budget-core";
import type {
    CreateVariableExpenseRequest,
    EntityId,
    RealtimeAction,
    UpdateVariableExpenseRequest
} from "@buddy/contracts";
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
import { VariableExpenseNotFoundException } from "../../domain/exceptions/variable-expense-not-found.exception";
import type { VariableExpense } from "../../domain/variable-expense.domain";
import { VariableExpenseRepository } from "../repositories/variable-expense.repository";
import { ExpenseAccountsService } from "./expense-accounts.service";

/**
 * Use cases of the variable expenses of a household. Every write locks the household first (`lockWritable`), refuses an
 * amount that is not a multiple of the monthly budget's rounding step (`AMOUNT_NOT_ROUNDED`, suggestion rounded up)
 * and an account the household does not have (`UNKNOWN_ACCOUNT`), and is pushed to the household room. Deleting a
 * household soft-deletes its variable expenses. Creating or deleting an expense runs the {@link ExpenseSyncHooks} in the
 * same transaction (the template adds or removes its line).
 */
@Injectable()
export class VariableExpensesService implements OnModuleInit {
    constructor(
        private readonly variableExpenseRepository: VariableExpenseRepository,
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

    /** Adds a variable expense, transferred to an account of the household; without `dueDay`, it has no due day. */
    public async create(householdId: EntityId, request: CreateVariableExpenseRequest): Promise<VariableExpense> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            await this.roundingService.assertRounded(householdId, request.amountCents, "expense", transaction);
            await this.expenseAccountsService.assertAccount(householdId, request.accountId, transaction);
            const expense = await this.variableExpenseRepository.create(
                {
                    accountId: request.accountId,
                    amountCents: request.amountCents,
                    dueDay: request.dueDay ?? null,
                    householdId,
                    id: this.idGenerator.generate(),
                    name: request.name
                },
                { transaction }
            );
            await this.expenseSyncHooks.expenseCreated(
                householdId,
                { expenseId: expense.id, expenseKind: "variable" },
                transaction
            );
            this.publish("created", expense, transaction);
            return expense;
        });
    }

    /** Soft-deletes the variable expense, with its template line. */
    public async delete(householdId: EntityId, id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const expense = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            await this.variableExpenseRepository.softDelete(householdId, id, { transaction });
            await this.expenseSyncHooks.expenseDeleted(
                householdId,
                { expenseId: id, expenseKind: "variable" },
                transaction
            );
            this.publish("deleted", expense, transaction);
        });
    }

    public async get(householdId: EntityId, id: EntityId): Promise<VariableExpense> {
        return this.findOrThrow(householdId, id);
    }

    /** The household's variable expenses, by name. */
    public async list(householdId: EntityId): Promise<VariableExpense[]> {
        return this.variableExpenseRepository.findAllByHouseholdId(householdId);
    }

    public onModuleInit(): void {
        this.roundingAppliers.register(async (householdId, rounding, transaction) =>
            this.applyRounding(householdId, rounding.variableExpenses, transaction)
        );
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.variableExpenseRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /**
     * Changes a variable expense; only the given fields change (`dueDay: null` removes the due day). A new amount
     * must follow the rounding rule, and a new account must belong to the household.
     */
    public async update(
        householdId: EntityId,
        id: EntityId,
        request: UpdateVariableExpenseRequest
    ): Promise<VariableExpense> {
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
            // A present `dueDay` replaces the current one (`null` removes it); a missing one keeps it.
            if (Object.hasOwn(request, "dueDay")) {
                expense.dueDay = request.dueDay ?? null;
            }
            expense.name = request.name ?? expense.name;
            await this.variableExpenseRepository.update(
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
            const expense = await this.variableExpenseRepository.findById(householdId, rewrite.id, {
                lock: RowLock.Update,
                transaction
            });
            if (!isDefined(expense)) {
                continue;
            }
            expense.amountCents = rewrite.afterCents;
            await this.variableExpenseRepository.update(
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
    ): Promise<VariableExpense> {
        const expense = await this.variableExpenseRepository.findById(householdId, id, options);
        if (!isDefined(expense)) {
            throw new VariableExpenseNotFoundException();
        }
        return expense;
    }

    private publish(action: RealtimeAction, expense: VariableExpense, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "variableExpense", householdId: expense.householdId, id: expense.id },
            transaction
        );
    }
}
