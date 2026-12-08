import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../transactions/database-transactions.mock";
import { HouseholdDeletionCascade } from "./household-deletion-cascade";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

describe("HouseholdDeletionCascade", () => {
    it("runs every handler in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const cascade = new HouseholdDeletionCascade();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        cascade.register(async (householdId, received) => {
            calls.push(`participants ${householdId} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        cascade.register(async (householdId) => {
            calls.push(`accounts ${householdId}`);
            return Promise.resolve();
        });

        await cascade.run(HOUSEHOLD_ID, transaction);

        expect(calls).toStrictEqual([`participants ${HOUSEHOLD_ID} true`, `accounts ${HOUSEHOLD_ID}`]);
    });

    it("does nothing without handlers", async () => {
        expect.hasAssertions();

        await expect(
            new HouseholdDeletionCascade().run(HOUSEHOLD_ID, new MockDatabaseTransactions())
        ).resolves.toBeUndefined();
    });
});
