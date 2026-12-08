import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { ParticipantRepository } from "../../application/repositories/participant.repository";
import { HOUSEHOLD_ID, PARTICIPANT_ID, participantFixture } from "../../testing/participant.mock";
import { ParticipantRepositoryLookup } from "./participant-repository-lookup";

describe("ParticipantRepositoryLookup", () => {
    let lookup: ParticipantRepositoryLookup;
    let repository: Mocked<ParticipantRepository>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(ParticipantRepositoryLookup).compile();
        lookup = unit;
        repository = unitRef.get(ParticipantRepository);
    });

    it("finds the participant under the given lock, as a reference", async () => {
        expect.hasAssertions();

        const transaction = new MockDatabaseTransactions();
        repository.findById.mockResolvedValue(participantFixture());

        await expect(
            lookup.find(HOUSEHOLD_ID, PARTICIPANT_ID, { lock: RowLock.Share, transaction })
        ).resolves.toStrictEqual({ id: PARTICIPANT_ID, name: "Alex", sortOrder: 0 });
        expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
            lock: RowLock.Share,
            transaction
        });
    });

    it("answers null for a participant the household does not have", async () => {
        expect.hasAssertions();

        repository.findById.mockResolvedValue(null);

        await expect(lookup.find(HOUSEHOLD_ID, PARTICIPANT_ID)).resolves.toBeNull();
    });

    it("lists the household's participants as references", async () => {
        expect.hasAssertions();

        repository.findAllByHouseholdId.mockResolvedValue([participantFixture()]);

        await expect(lookup.list(HOUSEHOLD_ID)).resolves.toStrictEqual([
            { id: PARTICIPANT_ID, name: "Alex", sortOrder: 0 }
        ]);
    });
});
