import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { AccountDeletionChecks } from "../../../../../common/household-resources/account-deletion-checks";
import { AccountLookup } from "../../../../../common/household-resources/account-lookup";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { AccountInUseException } from "../../domain/exceptions/account-in-use.exception";
import { UnknownAccountException } from "../../domain/exceptions/unknown-account.exception";
import {
    ACCOUNT_ID,
    FIXED_EXPENSE_ID,
    fixedExpenseFixture,
    HOUSEHOLD_ID,
    VARIABLE_EXPENSE_ID,
    variableExpenseFixture
} from "../../testing/expense.mock";
import { FixedExpenseRepository } from "../repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../repositories/variable-expense.repository";
import { ExpenseAccountsService } from "./expense-accounts.service";

describe("ExpenseAccountsService", () => {
    let service: ExpenseAccountsService;
    let accounts: Mocked<AccountLookup>;
    let fixedRepository: Mocked<FixedExpenseRepository>;
    let variableRepository: Mocked<VariableExpenseRepository>;
    let transaction: MockDatabaseTransactions;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(ExpenseAccountsService).compile();
        service = unit;
        accounts = unitRef.get(AccountLookup);
        fixedRepository = unitRef.get(FixedExpenseRepository);
        variableRepository = unitRef.get(VariableExpenseRepository);
        transaction = new MockDatabaseTransactions();
        fixedRepository.findAllByAccountId.mockResolvedValue([]);
        variableRepository.findAllByAccountId.mockResolvedValue([]);
    });

    describe("assertAccount", () => {
        it("reads the account of the household under a share lock", async () => {
            expect.hasAssertions();

            accounts.find.mockResolvedValue({ id: ACCOUNT_ID, name: "Joint" });

            await expect(service.assertAccount(HOUSEHOLD_ID, ACCOUNT_ID, transaction)).resolves.toBeUndefined();
            expect(accounts.find).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, { lock: RowLock.Share, transaction });
        });

        it("refuses an account the household does not have (unknown, deleted or of another household)", async () => {
            expect.hasAssertions();

            accounts.find.mockResolvedValue(null);

            await expect(service.assertAccount(HOUSEHOLD_ID, ACCOUNT_ID, transaction)).rejects.toThrow(
                UnknownAccountException
            );
        });
    });

    describe("account deletion check", () => {
        async function registeredCheck(): Promise<AccountDeletionChecks> {
            const checks = new AccountDeletionChecks();
            const { unit, unitRef } = await TestBed.solitary(ExpenseAccountsService)
                .mock(AccountDeletionChecks)
                .final(checks)
                .compile();
            unit.onModuleInit();
            fixedRepository = unitRef.get(FixedExpenseRepository);
            variableRepository = unitRef.get(VariableExpenseRepository);
            fixedRepository.findAllByAccountId.mockResolvedValue([]);
            variableRepository.findAllByAccountId.mockResolvedValue([]);
            return checks;
        }

        it("lets an account no expense uses be deleted, reading the expenses under a share lock", async () => {
            expect.hasAssertions();

            const checks = await registeredCheck();

            await expect(checks.assertDeletable(HOUSEHOLD_ID, ACCOUNT_ID, transaction)).resolves.toBeUndefined();
            expect(fixedRepository.findAllByAccountId).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
                lock: RowLock.Share,
                transaction
            });
            expect(variableRepository.findAllByAccountId).toHaveBeenCalledWith(HOUSEHOLD_ID, ACCOUNT_ID, {
                lock: RowLock.Share,
                transaction
            });
        });

        it("refuses with ACCOUNT_IN_USE and the expenses using the account", async () => {
            expect.hasAssertions();

            const checks = await registeredCheck();
            fixedRepository.findAllByAccountId.mockResolvedValue([fixedExpenseFixture()]);
            variableRepository.findAllByAccountId.mockResolvedValue([variableExpenseFixture()]);

            const error: unknown = await checks
                .assertDeletable(HOUSEHOLD_ID, ACCOUNT_ID, transaction)
                .catch((reason: unknown) => reason);

            expect(error).toBeInstanceOf(AccountInUseException);
            expect((error as AccountInUseException).expenses).toStrictEqual([
                { id: FIXED_EXPENSE_ID, kind: "fixed", name: "Rent" },
                { id: VARIABLE_EXPENSE_ID, kind: "variable", name: "Groceries" }
            ]);
        });

        it("refuses when only a variable expense uses the account", async () => {
            expect.hasAssertions();

            const checks = await registeredCheck();
            variableRepository.findAllByAccountId.mockResolvedValue([variableExpenseFixture()]);

            await expect(checks.assertDeletable(HOUSEHOLD_ID, ACCOUNT_ID, transaction)).rejects.toThrow(
                AccountInUseException
            );
        });
    });
});
