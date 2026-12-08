import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { IncomeDeletionCascade } from "./income-deletion-cascade";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const INCOME_ID = "019b0e2a-b4c5-76d7-82e3-5e6f708192a3";

describe("IncomeDeletionCascade", () => {
    it("runs every handler in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const cascade = new IncomeDeletionCascade();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        cascade.register(async (householdId, incomeIds, received) => {
            calls.push(`template ${householdId} ${incomeIds.join(",")} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        cascade.register(async () => {
            calls.push("other");
            return Promise.resolve();
        });

        await cascade.run(HOUSEHOLD_ID, [INCOME_ID], transaction);

        expect(calls).toStrictEqual([`template ${HOUSEHOLD_ID} ${INCOME_ID} true`, "other"]);
    });

    it("skips the handlers when no income is deleted", async () => {
        expect.hasAssertions();

        const cascade = new IncomeDeletionCascade();
        const calls: string[] = [];
        cascade.register(async () => {
            calls.push("called");
            return Promise.resolve();
        });

        await cascade.run(HOUSEHOLD_ID, [], new MockDatabaseTransactions());

        expect(calls).toStrictEqual([]);
    });
});
