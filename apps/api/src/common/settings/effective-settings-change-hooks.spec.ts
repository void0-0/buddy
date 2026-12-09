import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../transactions/database-transactions.mock";
import { EffectiveSettingsChangeHooks } from "./effective-settings-change-hooks";

const CHANGE = {
    after: { amountRounding: "dollar" as const },
    before: { amountRounding: "exact" as const },
    householdId: "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b",
    moduleId: "monthly-budget" as const
};

describe("EffectiveSettingsChangeHooks", () => {
    it("runs every handler in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const hooks = new EffectiveSettingsChangeHooks();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        hooks.register("monthly-budget", async (change, received) => {
            calls.push(
                `first ${change.householdId} ${change.after.amountRounding} ${String(received === transaction)}`
            );
            return Promise.resolve();
        });
        hooks.register("monthly-budget", async () => {
            calls.push("second");
            return Promise.resolve();
        });

        await hooks.run(CHANGE, transaction);

        expect(calls).toStrictEqual([`first ${CHANGE.householdId} dollar true`, "second"]);
    });

    it("does nothing without handlers", async () => {
        expect.hasAssertions();

        await expect(
            new EffectiveSettingsChangeHooks().run(CHANGE, new MockDatabaseTransactions())
        ).resolves.toBeUndefined();
    });
});
