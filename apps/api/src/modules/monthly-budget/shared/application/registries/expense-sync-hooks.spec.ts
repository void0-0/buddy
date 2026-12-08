import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { ExpenseSyncHooks } from "./expense-sync-hooks";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const EXPENSE = { expenseId: "019b0e2a-d6e7-78f9-84a5-708192a3b4c5", expenseKind: "fixed" as const };

describe("ExpenseSyncHooks", () => {
    it("runs the created handlers in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const hooks = new ExpenseSyncHooks();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        hooks.onCreated(async (householdId, expense, received) => {
            calls.push(`first ${householdId} ${expense.expenseId} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        hooks.onCreated(async () => {
            calls.push("second");
            return Promise.resolve();
        });
        hooks.onDeleted(async () => {
            calls.push("deleted");
            return Promise.resolve();
        });

        await hooks.expenseCreated(HOUSEHOLD_ID, EXPENSE, transaction);

        expect(calls).toStrictEqual([`first ${HOUSEHOLD_ID} ${EXPENSE.expenseId} true`, "second"]);
    });

    it("runs only the deleted handlers for a deletion", async () => {
        expect.hasAssertions();

        const hooks = new ExpenseSyncHooks();
        const calls: string[] = [];
        hooks.onCreated(async () => {
            calls.push("created");
            return Promise.resolve();
        });
        hooks.onDeleted(async (_householdId, expense) => {
            calls.push(`deleted ${expense.expenseKind}`);
            return Promise.resolve();
        });

        await hooks.expenseDeleted(HOUSEHOLD_ID, EXPENSE, new MockDatabaseTransactions());

        expect(calls).toStrictEqual(["deleted fixed"]);
    });

    it("does nothing without handlers", async () => {
        expect.hasAssertions();

        await expect(
            new ExpenseSyncHooks().expenseCreated(HOUSEHOLD_ID, EXPENSE, new MockDatabaseTransactions())
        ).resolves.toBeUndefined();
    });
});
