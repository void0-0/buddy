import { roundingImpact } from "@buddy/budget-core";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { AccountLookup } from "../../../../common/household-resources/account-lookup";
import { ParticipantLookup } from "../../../../common/household-resources/participant-lookup";
import { MockDatabaseTransactions } from "../../../../common/transactions/database-transactions.mock";
import { FixedExpenseRepository } from "../../expenses/application/repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../../expenses/application/repositories/variable-expense.repository";
import {
    ACCOUNT_ID,
    FIXED_EXPENSE_ID,
    fixedExpenseFixture,
    VARIABLE_EXPENSE_ID,
    variableExpenseFixture
} from "../../expenses/testing/expense.mock";
import { IncomeRepository } from "../../incomes/application/repositories/income.repository";
import {
    HOUSEHOLD_ID,
    INCOME_ID,
    incomeFixture,
    OTHER_PARTICIPANT_ID,
    PARTICIPANT_ID
} from "../../incomes/testing/income.mock";
import { RepositoryMonthlyBudgetResourcesReader } from "./repository-monthly-budget-resources-reader";

const SAM_INCOME_ID = "019b0e2a-c5d6-77e8-83f4-6f708192a3b4";

describe("RepositoryMonthlyBudgetResourcesReader", () => {
    let reader: RepositoryMonthlyBudgetResourcesReader;
    let participants: Mocked<ParticipantLookup>;
    let incomes: Mocked<IncomeRepository>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(RepositoryMonthlyBudgetResourcesReader).compile();
        reader = unit;
        participants = unitRef.get(ParticipantLookup);
        incomes = unitRef.get(IncomeRepository);
        participants.list.mockResolvedValue([
            { id: OTHER_PARTICIPANT_ID, name: "Sam", sortOrder: 0 },
            { id: PARTICIPANT_ID, name: "Alex", sortOrder: 1 }
        ]);
        unitRef.get(AccountLookup).list.mockResolvedValue([{ id: ACCOUNT_ID, name: "Joint" }]);
        incomes.findAllByHouseholdId.mockResolvedValue([
            incomeFixture({ amountCents: 200_050 }),
            incomeFixture({ id: SAM_INCOME_ID, name: "Wages", participantId: OTHER_PARTICIPANT_ID })
        ]);
        unitRef.get(FixedExpenseRepository).findAllByHouseholdId.mockResolvedValue([fixedExpenseFixture()]);
        unitRef
            .get(VariableExpenseRepository)
            .findAllByHouseholdId.mockResolvedValue([variableExpenseFixture({ amountCents: 60_001 })]);
    });

    it("reads the household's resources, incomes in participant order", async () => {
        expect.hasAssertions();

        await expect(reader.read(HOUSEHOLD_ID)).resolves.toStrictEqual({
            accounts: [{ id: ACCOUNT_ID, name: "Joint" }],
            fixedExpenses: [
                {
                    accountId: ACCOUNT_ID,
                    amountCents: 120_000,
                    dueDay: { day: 1, kind: "day" },
                    id: FIXED_EXPENSE_ID,
                    name: "Rent"
                }
            ],
            incomes: [
                {
                    amountCents: 200_000,
                    id: SAM_INCOME_ID,
                    name: "Wages",
                    participantId: OTHER_PARTICIPANT_ID,
                    schedule: { kind: "first" }
                },
                {
                    amountCents: 200_050,
                    id: INCOME_ID,
                    name: "Salary",
                    participantId: PARTICIPANT_ID,
                    schedule: { kind: "first" }
                }
            ],
            participants: [
                { id: OTHER_PARTICIPANT_ID, name: "Sam", sortOrder: 0 },
                { id: PARTICIPANT_ID, name: "Alex", sortOrder: 1 }
            ],
            variableExpenses: [
                { accountId: ACCOUNT_ID, amountCents: 60_001, dueDay: null, id: VARIABLE_EXPENSE_ID, name: "Groceries" }
            ]
        });
        expect(participants.list).toHaveBeenCalledWith(HOUSEHOLD_ID, {});
        expect(incomes.findAllByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {});
    });

    it("reads every resource in the given transaction", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();

        await reader.read(HOUSEHOLD_ID, { transaction });

        expect(participants.list).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
        expect(incomes.findAllByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
    });

    it("lets the rounding impact name the incomes and expenses that will not conform", async () => {
        expect.hasAssertions();

        const { items } = roundingImpact({ ...(await reader.read(HOUSEHOLD_ID)), template: { lines: [] } }, "dollar");

        expect(items).toStrictEqual([
            {
                amountCents: 200_050,
                direction: "floor",
                expenseName: null,
                incomeName: "Salary",
                participantName: "Alex",
                suggestedCents: 200_000,
                target: { incomeId: INCOME_ID, kind: "income" }
            },
            {
                amountCents: 60_001,
                direction: "ceil",
                expenseName: "Groceries",
                incomeName: null,
                participantName: null,
                suggestedCents: 60_100,
                target: { expenseId: VARIABLE_EXPENSE_ID, kind: "variableExpense" }
            }
        ]);
    });
});
