import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { MonthlyBudgetRoundingAppliers } from "./monthly-budget-rounding-appliers";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const ROUNDING = { fixedExpenses: [], incomes: [], lines: [], variableExpenses: [] };

describe("MonthlyBudgetRoundingAppliers", () => {
    it("runs every applier in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const appliers = new MonthlyBudgetRoundingAppliers();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        appliers.register(async (householdId, rounding, received) => {
            calls.push(`incomes ${householdId} ${String(rounding === ROUNDING)} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        appliers.register(async () => {
            calls.push("template");
            return Promise.resolve();
        });

        await appliers.apply(HOUSEHOLD_ID, ROUNDING, transaction);

        expect(calls).toStrictEqual([`incomes ${HOUSEHOLD_ID} true true`, "template"]);
    });
});
