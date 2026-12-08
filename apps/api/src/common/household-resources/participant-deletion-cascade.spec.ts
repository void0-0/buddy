import { describe, expect, it } from "vitest";

import { MockDatabaseTransactions } from "../transactions/database-transactions.mock";
import { ParticipantDeletionCascade } from "./participant-deletion-cascade";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const PARTICIPANT_ID = "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70";

describe("ParticipantDeletionCascade", () => {
    it("runs every handler in registration order, in the given transaction", async () => {
        expect.hasAssertions();

        const cascade = new ParticipantDeletionCascade();
        const transaction = new MockDatabaseTransactions();
        const calls: string[] = [];
        cascade.register(async (householdId, participantId, received) => {
            calls.push(`incomes ${householdId} ${participantId} ${String(received === transaction)}`);
            return Promise.resolve();
        });
        cascade.register(async (_householdId, participantId) => {
            calls.push(`other ${participantId}`);
            return Promise.resolve();
        });

        await cascade.run(HOUSEHOLD_ID, PARTICIPANT_ID, transaction);

        expect(calls).toStrictEqual([`incomes ${HOUSEHOLD_ID} ${PARTICIPANT_ID} true`, `other ${PARTICIPANT_ID}`]);
    });

    it("does nothing without handlers", async () => {
        expect.hasAssertions();

        await expect(
            new ParticipantDeletionCascade().run(HOUSEHOLD_ID, PARTICIPANT_ID, new MockDatabaseTransactions())
        ).resolves.toBeUndefined();
    });
});
