import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { IncomeChangeHooks } from "./income-change-hooks";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const CHANGE = {
    incomeId: "019b0e2a-b4c5-76d7-82e3-5e6f708192a3",
    next: { participantId: "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70", schedule: { kind: "first" as const } },
    previous: {
        participantId: "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70",
        schedule: { anchorDate: "2026-01-09", kind: "biweekly" as const }
    }
};

describe("IncomeChangeHooks", () => {
    it("runs every handler in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const hooks = new IncomeChangeHooks();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        hooks.register(async (householdId, change, received) => {
            calls.push(`template ${householdId} ${change.incomeId} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        hooks.register(async () => {
            calls.push("other");
            return Promise.resolve();
        });

        await hooks.run(HOUSEHOLD_ID, CHANGE, transaction);

        expect(calls).toStrictEqual([`template ${HOUSEHOLD_ID} ${CHANGE.incomeId} true`, "other"]);
    });
});
