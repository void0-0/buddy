import { DomainErrorCode } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { StaticEffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader.mock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { ExpenseSyncHooks } from "../../../shared/application/registries/expense-sync-hooks";
import { MonthlyBudgetRoundingAppliers } from "../../../shared/application/registries/monthly-budget-rounding-appliers";
import { MonthlyBudgetRoundingService } from "../../../shared/application/services/monthly-budget-rounding.service";
import { AmountNotRoundedException } from "../../../shared/domain/exceptions/amount-not-rounded.exception";
import { UnknownAccountException } from "../../domain/exceptions/unknown-account.exception";
import { VariableExpenseNotFoundException } from "../../domain/exceptions/variable-expense-not-found.exception";
import {
    ACCOUNT_ID,
    VARIABLE_EXPENSE_ID,
    variableExpenseFixture,
    HOUSEHOLD_ID,
    OTHER_ACCOUNT_ID
} from "../../testing/expense.mock";
import { VariableExpenseRepository } from "../repositories/variable-expense.repository";
import { ExpenseAccountsService } from "./expense-accounts.service";
import { VariableExpensesService } from "./variable-expenses.service";

const CREATE_REQUEST = {
    accountId: ACCOUNT_ID,
    amountCents: 60_000,
    name: "Groceries"
};

describe("VariableExpensesService", () => {
    let service: VariableExpensesService;
    let repository: Mocked<VariableExpenseRepository>;
    let expenseAccounts: Mocked<ExpenseAccountsService>;
    let rounding: Mocked<MonthlyBudgetRoundingService>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;
    let householdContext: Mocked<HouseholdContextResolver>;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(IdGenerator)
            .final({ generate: () => VARIABLE_EXPENSE_ID })
            .compile();
        service = unit;
        repository = unitRef.get(VariableExpenseRepository);
        expenseAccounts = unitRef.get(ExpenseAccountsService);
        rounding = unitRef.get(MonthlyBudgetRoundingService);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
    });

    describe("household lock", () => {
        it.each([
            ["create", async (unit: VariableExpensesService) => unit.create(HOUSEHOLD_ID, CREATE_REQUEST)],
            [
                "update",
                async (unit: VariableExpensesService) => unit.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { name: "X" })
            ],
            ["delete", async (unit: VariableExpensesService) => unit.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID)]
        ])("locks the household first and refuses to %s when it no longer accepts writes", async (_label, write) => {
            expect.hasAssertions();

            const archived = new ConflictDomainException(DomainErrorCode.HOUSEHOLD_ARCHIVED, "archived");
            householdContext.lockWritable.mockRejectedValue(archived);

            await expect(write(service)).rejects.toBe(archived);
            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[0]);
            expect(repository.create).not.toHaveBeenCalled();
            expect(repository.update).not.toHaveBeenCalled();
            expect(repository.softDelete).not.toHaveBeenCalled();
        });
    });

    describe("household deletion", () => {
        it("soft-deletes the household's variable expenses with it", async () => {
            expect.hasAssertions();

            const cascade = new HouseholdDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
                .mock(HouseholdDeletionCascade)
                .final(cascade)
                .compile();
            unit.onModuleInit();
            const transaction = new MockDatabaseTransactions();

            await cascade.run(HOUSEHOLD_ID, transaction);

            expect(unitRef.get(VariableExpenseRepository).softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction
            });
        });
    });

    describe("concurrent deletion", () => {
        it.each([
            [
                "update",
                async (unit: VariableExpensesService) => unit.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { name: "X" })
            ],
            ["delete", async (unit: VariableExpensesService) => unit.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID)]
        ])(
            "reads the row FOR UPDATE to %s it, so a row deleted meanwhile is NOT_FOUND, without event",
            async (_label, write) => {
                expect.hasAssertions();

                repository.findById.mockResolvedValue(null);

                await expect(write(service)).rejects.toThrow(VariableExpenseNotFoundException);
                expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, {
                    lock: RowLock.Update,
                    transaction: transactions.spawned[0]
                });
                expect(publisher.publish).not.toHaveBeenCalled();
            }
        );
    });

    describe("create", () => {
        it("checks the amount and the account, creates the expense and publishes it after the commit", async () => {
            expect.hasAssertions();

            const created = variableExpenseFixture();
            repository.create.mockResolvedValue(created);

            await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).resolves.toBe(created);

            const transaction = transactions.spawned[0];

            expect(rounding.assertRounded).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                60_000,
                "expense",
                transactions.spawned[0]
            );
            expect(expenseAccounts.assertAccount).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, transaction);
            expect(repository.create).toHaveBeenCalledWith(
                { ...CREATE_REQUEST, dueDay: null, householdId: HOUSEHOLD_ID, id: VARIABLE_EXPENSE_ID },
                { transaction }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "variableExpense", householdId: HOUSEHOLD_ID, id: VARIABLE_EXPENSE_ID },
                transaction
            );
        });

        it("keeps the given due day", async () => {
            expect.hasAssertions();

            repository.create.mockResolvedValue(variableExpenseFixture({ dueDay: { day: 15, kind: "day" } }));

            await service.create(HOUSEHOLD_ID, { ...CREATE_REQUEST, dueDay: { day: 15, kind: "day" } });

            expect(repository.create).toHaveBeenCalledWith(
                expect.objectContaining({ dueDay: { day: 15, kind: "day" } }),
                {
                    transaction: transactions.spawned[0]
                }
            );
        });

        it("refuses a non-conforming amount without writing", async () => {
            expect.hasAssertions();

            rounding.assertRounded.mockRejectedValue(new AmountNotRoundedException(120_050, "dollar", "ceil"));

            await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).rejects.toThrow(AmountNotRoundedException);
            expect(repository.create).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("refuses an account the household does not have", async () => {
            expect.hasAssertions();

            expenseAccounts.assertAccount.mockRejectedValue(new UnknownAccountException());

            await expect(service.create(HOUSEHOLD_ID, CREATE_REQUEST)).rejects.toThrow(UnknownAccountException);
            expect(repository.create).not.toHaveBeenCalled();
        });
    });

    describe("rounding with the effective setting", () => {
        it("answers AMOUNT_NOT_ROUNDED with the amount rounded up for a variable expense", async () => {
            expect.hasAssertions();

            const { unit } = await TestBed.solitary(VariableExpensesService)
                .mock(MonthlyBudgetRoundingService)
                .final(
                    new MonthlyBudgetRoundingService(
                        new StaticEffectiveSettingsReader({ amountRounding: "multipleOf5" })
                    )
                )
                .mock(DatabaseTransactionsFactory)
                .final(new MockDatabaseTransactionsFactory())
                .compile();

            const error: unknown = await unit
                .create(HOUSEHOLD_ID, { ...CREATE_REQUEST, amountCents: 120_100 })
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(AmountNotRoundedException);
            expect((error as AmountNotRoundedException).toResponse()).toMatchObject({
                amountCents: 120_100,
                direction: "ceil",
                rounding: "multipleOf5",
                suggestedCents: 120_500
            });
        });
    });

    describe("get", () => {
        it("throws NOT_FOUND for an expense of another household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.get(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID)).rejects.toThrow(
                VariableExpenseNotFoundException
            );
        });
    });

    describe("update", () => {
        it("changes only the given fields, without checking what did not change", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(variableExpenseFixture());

            await expect(
                service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { dueDay: { kind: "last" } })
            ).resolves.toMatchObject({ amountCents: 60_000, dueDay: { kind: "last" }, name: "Groceries" });
            expect(rounding.assertRounded).not.toHaveBeenCalled();
            expect(expenseAccounts.assertAccount).not.toHaveBeenCalled();
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                VARIABLE_EXPENSE_ID,
                { accountId: ACCOUNT_ID, amountCents: 60_000, dueDay: { kind: "last" }, name: "Groceries" },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "variableExpense", householdId: HOUSEHOLD_ID, id: VARIABLE_EXPENSE_ID },
                transactions.spawned[0]
            );
        });

        it("removes the due day with null and keeps it when missing", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(variableExpenseFixture({ dueDay: { day: 15, kind: "day" } }));

            await expect(service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { name: "Food" })).resolves.toMatchObject({
                dueDay: { day: 15, kind: "day" }
            });

            repository.findById.mockResolvedValue(variableExpenseFixture({ dueDay: { day: 15, kind: "day" } }));

            await expect(service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { dueDay: null })).resolves.toMatchObject({
                dueDay: null
            });
        });

        it("checks a new amount and a new account", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(variableExpenseFixture());

            await service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, {
                accountId: OTHER_ACCOUNT_ID,
                amountCents: 125_000
            });

            expect(rounding.assertRounded).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                125_000,
                "expense",
                transactions.spawned[0]
            );
            expect(expenseAccounts.assertAccount).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                OTHER_ACCOUNT_ID,
                transactions.spawned[0]
            );
        });

        it("refuses moving the expense to an account the household does not have", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(variableExpenseFixture());
            expenseAccounts.assertAccount.mockRejectedValue(new UnknownAccountException());

            await expect(
                service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { accountId: OTHER_ACCOUNT_ID })
            ).rejects.toThrow(UnknownAccountException);
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("throws NOT_FOUND without writing", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.update(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, { name: "X" })).rejects.toThrow(
                VariableExpenseNotFoundException
            );
            expect(repository.update).not.toHaveBeenCalled();
        });
    });

    describe("template sync", () => {
        it("runs the expense sync hooks in the creating transaction, after the write", async () => {
            expect.hasAssertions();

            const hooks = new ExpenseSyncHooks();
            const order: string[] = [];
            hooks.onCreated(async (householdId, expense, transaction) => {
                order.push(`line ${householdId} ${expense.expenseKind} ${expense.expenseId}`);

                expect(transaction).toBe(transactions.spawned[0]);

                return Promise.resolve();
            });
            const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
                .mock(ExpenseSyncHooks)
                .final(hooks)
                .mock(DatabaseTransactionsFactory)
                .final(transactions)
                .compile();
            unitRef.get(VariableExpenseRepository).create.mockImplementation(async () => {
                order.push("expense");
                return Promise.resolve(variableExpenseFixture());
            });

            await unit.create(HOUSEHOLD_ID, CREATE_REQUEST);

            expect(order).toStrictEqual(["expense", `line ${HOUSEHOLD_ID} variable ${VARIABLE_EXPENSE_ID}`]);
        });

        it("runs the expense deletion hooks in the deleting transaction, after the soft delete", async () => {
            expect.hasAssertions();

            const hooks = new ExpenseSyncHooks();
            const order: string[] = [];
            hooks.onDeleted(async (_householdId, expense) => {
                order.push(`line ${expense.expenseKind} ${expense.expenseId}`);
                return Promise.resolve();
            });
            const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
                .mock(ExpenseSyncHooks)
                .final(hooks)
                .mock(DatabaseTransactionsFactory)
                .final(transactions)
                .compile();
            const expenses = unitRef.get(VariableExpenseRepository);
            expenses.findById.mockResolvedValue(variableExpenseFixture());
            expenses.softDelete.mockImplementation(async () => {
                order.push("expense");
                return Promise.resolve();
            });

            await unit.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID);

            expect(order).toStrictEqual(["expense", `line variable ${VARIABLE_EXPENSE_ID}`]);
        });

        it("does not touch the template when the deletion is refused", async () => {
            expect.hasAssertions();

            const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
                .mock(DatabaseTransactionsFactory)
                .final(transactions)
                .compile();
            unitRef.get(VariableExpenseRepository).findById.mockResolvedValue(null);

            await expect(unit.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID)).rejects.toThrow(
                VariableExpenseNotFoundException
            );
            expect(unitRef.get(ExpenseSyncHooks).expenseDeleted).not.toHaveBeenCalled();
        });
    });

    describe("delete", () => {
        it("soft-deletes the expense and publishes it", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(variableExpenseFixture());

            await service.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID);

            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, {
                transaction: transactions.spawned[0]
            });
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "deleted", entity: "variableExpense", householdId: HOUSEHOLD_ID, id: VARIABLE_EXPENSE_ID },
                transactions.spawned[0]
            );
        });

        it("throws NOT_FOUND without deleting", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.delete(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID)).rejects.toThrow(
                VariableExpenseNotFoundException
            );
            expect(repository.softDelete).not.toHaveBeenCalled();
        });
    });

    describe("rounding rewrite", () => {
        it("writes each rewritten expense amount, locked first, and publishes it", async () => {
            expect.hasAssertions();

            const appliers = new MonthlyBudgetRoundingAppliers();
            const { unit, unitRef } = await TestBed.solitary(VariableExpensesService)
                .mock(MonthlyBudgetRoundingAppliers)
                .final(appliers)
                .compile();
            unit.onModuleInit();
            const expenses = unitRef.get(VariableExpenseRepository);
            expenses.findById.mockResolvedValue(variableExpenseFixture({ amountCents: 120_050 }));
            const transaction = new MockDatabaseTransactions();

            await appliers.apply(
                HOUSEHOLD_ID,
                {
                    fixedExpenses: [],
                    incomes: [],
                    lines: [],
                    variableExpenses: [{ afterCents: 120_100, beforeCents: 120_050, id: VARIABLE_EXPENSE_ID }]
                },
                transaction
            );

            expect(expenses.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, VARIABLE_EXPENSE_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(expenses.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                VARIABLE_EXPENSE_ID,
                expect.objectContaining({ amountCents: 120_100 }),
                { transaction }
            );
            expect(unitRef.get(RealtimeEventPublisher).publish).toHaveBeenCalledWith(
                { action: "updated", entity: "variableExpense", householdId: HOUSEHOLD_ID, id: VARIABLE_EXPENSE_ID },
                transaction
            );
        });
    });
});
