import { describe, expect, it } from "vitest";

import { ConflictDomainException } from "../domain/exceptions/domain.exception";
import { MockDatabaseTransactions } from "../transactions/database-transactions.mock";
import { AccountDeletionChecks } from "./account-deletion-checks";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const ACCOUNT_ID = "019b0e2a-92a3-74b5-80c1-3c4d5e6f7081";

describe("AccountDeletionChecks", () => {
    it("runs every check in the given transaction and accepts when none refuses", async () => {
        expect.hasAssertions();

        const checks = new AccountDeletionChecks();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        checks.register(async (householdId, accountId, received) => {
            calls.push(`${householdId} ${accountId} ${String(received === transaction)}`);
            return Promise.resolve();
        });

        await expect(checks.assertDeletable(HOUSEHOLD_ID, ACCOUNT_ID, transaction)).resolves.toBeUndefined();
        expect(calls).toStrictEqual([`${HOUSEHOLD_ID} ${ACCOUNT_ID} true`]);
    });

    it("throws the first refusal and skips the next checks", async () => {
        expect.hasAssertions();

        const checks = new AccountDeletionChecks();
        const refusal = new ConflictDomainException("ACCOUNT_IN_USE", "in use");
        let nextRan = false;
        checks.register(async () => Promise.reject(refusal));
        checks.register(async () => {
            nextRan = true;
            return Promise.resolve();
        });

        await expect(checks.assertDeletable(HOUSEHOLD_ID, ACCOUNT_ID, new MockDatabaseTransactions())).rejects.toBe(
            refusal
        );
        expect(nextRan).toBe(false);
    });
});
