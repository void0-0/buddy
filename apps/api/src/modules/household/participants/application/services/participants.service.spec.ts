import { DomainErrorCode, PARTICIPANT_SORT_ORDER_MAX } from "@buddy/contracts";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { ParticipantDeletionCascade } from "../../../../../common/household-resources/participant-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { ParticipantNameAlreadyUsedException } from "../../domain/exceptions/participant-name-already-used.exception";
import { ParticipantNotFoundException } from "../../domain/exceptions/participant-not-found.exception";
import { ParticipantSortOrderOutOfRangeException } from "../../domain/exceptions/participant-sort-order-out-of-range.exception";
import { HOUSEHOLD_ID, PARTICIPANT_ID, participantFixture } from "../../testing/participant.mock";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ParticipantsService } from "./participants.service";

describe("ParticipantsService", () => {
    let service: ParticipantsService;
    let repository: Mocked<ParticipantRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;
    let householdContext: Mocked<HouseholdContextResolver>;
    let participantCascade: Mocked<ParticipantDeletionCascade>;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(ParticipantsService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(IdGenerator)
            .final({ generate: () => PARTICIPANT_ID })
            .compile();
        service = unit;
        repository = unitRef.get(ParticipantRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
        householdContext = unitRef.get(HouseholdContextResolver);
        participantCascade = unitRef.get(ParticipantDeletionCascade);
        repository.existsWithName.mockResolvedValue(false);
    });

    describe("household lock", () => {
        it("locks the household before any write, in the write transaction", async () => {
            expect.hasAssertions();

            repository.findLastSortOrder.mockResolvedValue(null);
            repository.create.mockResolvedValue(participantFixture());

            await service.create(HOUSEHOLD_ID, { name: "Alex" });

            expect(householdContext.lockWritable).toHaveBeenCalledWith(HOUSEHOLD_ID, transactions.spawned[0]);
            expect(householdContext.lockWritable).toHaveBeenCalledBefore(repository.create);
        });

        it.each([
            ["create", async (unit: ParticipantsService) => unit.create(HOUSEHOLD_ID, { name: "Alex" })],
            ["update", async (unit: ParticipantsService) => unit.update(HOUSEHOLD_ID, PARTICIPANT_ID, { name: "Sam" })],
            ["delete", async (unit: ParticipantsService) => unit.delete(HOUSEHOLD_ID, PARTICIPANT_ID)]
        ])("refuses to %s on a household that no longer accepts writes", async (_label, write) => {
            expect.hasAssertions();

            const archived = new ConflictDomainException(DomainErrorCode.HOUSEHOLD_ARCHIVED, "archived");
            householdContext.lockWritable.mockRejectedValue(archived);

            await expect(write(service)).rejects.toBe(archived);
            expect(repository.create).not.toHaveBeenCalled();
            expect(repository.update).not.toHaveBeenCalled();
            expect(repository.softDelete).not.toHaveBeenCalled();
        });
    });

    describe("household deletion", () => {
        it("soft-deletes the household's participants with it", async () => {
            expect.hasAssertions();

            const cascade = new HouseholdDeletionCascade();
            const { unit, unitRef } = await TestBed.solitary(ParticipantsService)
                .mock(HouseholdDeletionCascade)
                .final(cascade)
                .compile();
            unit.onModuleInit();
            const transaction = new MockDatabaseTransactions();

            await cascade.run(HOUSEHOLD_ID, transaction);

            expect(unitRef.get(ParticipantRepository).softDeleteByHouseholdId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                transaction
            });
        });
    });

    describe("concurrent deletion", () => {
        it.each([
            ["update", async (unit: ParticipantsService) => unit.update(HOUSEHOLD_ID, PARTICIPANT_ID, { name: "Sam" })],
            ["delete", async (unit: ParticipantsService) => unit.delete(HOUSEHOLD_ID, PARTICIPANT_ID)]
        ])(
            "reads the row FOR UPDATE to %s it, so a row deleted meanwhile is NOT_FOUND, without event",
            async (_label, write) => {
                expect.hasAssertions();

                repository.findById.mockResolvedValue(null);

                await expect(write(service)).rejects.toThrow(ParticipantNotFoundException);
                expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                    lock: RowLock.Update,
                    transaction: transactions.spawned[0]
                });
                expect(publisher.publish).not.toHaveBeenCalled();
            }
        );
    });

    describe("create", () => {
        it("appends the participant after the last one and publishes it to the household room", async () => {
            expect.hasAssertions();

            const created = participantFixture({ sortOrder: 3 });
            repository.findLastSortOrder.mockResolvedValue(2);
            repository.create.mockResolvedValue(created);

            await expect(service.create(HOUSEHOLD_ID, { name: "Alex" })).resolves.toBe(created);

            const transaction = transactions.spawned[0];

            expect(repository.findLastSortOrder).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Update,
                transaction
            });

            expect(repository.create).toHaveBeenCalledWith(
                { householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID, name: "Alex", sortOrder: 3 },
                { transaction }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "participant", householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID },
                transaction
            );
            expect(transaction?.committed).toBe(true);
        });

        it("starts at 0 in a household without participants", async () => {
            expect.hasAssertions();

            repository.findLastSortOrder.mockResolvedValue(null);
            repository.create.mockResolvedValue(participantFixture());

            await service.create(HOUSEHOLD_ID, { name: "Alex" });

            expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ sortOrder: 0 }), {
                transaction: transactions.spawned[0]
            });
        });

        it("refuses a name already used in the household", async () => {
            expect.hasAssertions();

            repository.existsWithName.mockResolvedValue(true);

            await expect(service.create(HOUSEHOLD_ID, { name: "alex" })).rejects.toThrow(
                ParticipantNameAlreadyUsedException
            );
            expect(repository.existsWithName).toHaveBeenCalledWith(HOUSEHOLD_ID, "alex", {
                transaction: transactions.spawned[0]
            });
            expect(repository.create).not.toHaveBeenCalled();
        });

        it("refuses to append past the maximum sortOrder", async () => {
            expect.hasAssertions();

            repository.findLastSortOrder.mockResolvedValue(PARTICIPANT_SORT_ORDER_MAX);

            await expect(service.create(HOUSEHOLD_ID, { name: "Alex" })).rejects.toThrow(
                ParticipantSortOrderOutOfRangeException
            );
            expect(repository.create).not.toHaveBeenCalled();
        });

        it("keeps the given sortOrder", async () => {
            expect.hasAssertions();

            repository.create.mockResolvedValue(participantFixture({ sortOrder: 7 }));

            await service.create(HOUSEHOLD_ID, { name: "Alex", sortOrder: 7 });

            expect(repository.findLastSortOrder).not.toHaveBeenCalled();
            expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ sortOrder: 7 }), {
                transaction: transactions.spawned[0]
            });
        });
    });

    describe("get", () => {
        it("returns the participant of the household", async () => {
            expect.hasAssertions();

            const participant = participantFixture();
            repository.findById.mockResolvedValue(participant);

            await expect(service.get(HOUSEHOLD_ID, PARTICIPANT_ID)).resolves.toBe(participant);
            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, undefined);
        });

        it("throws NOT_FOUND for a participant of another household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.get(HOUSEHOLD_ID, PARTICIPANT_ID)).rejects.toThrow(ParticipantNotFoundException);
        });
    });

    describe("update", () => {
        it("changes only the given fields", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(participantFixture({ name: "Alex", sortOrder: 0 }));

            await expect(service.update(HOUSEHOLD_ID, PARTICIPANT_ID, { sortOrder: 5 })).resolves.toMatchObject({
                name: "Alex",
                sortOrder: 5
            });
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                PARTICIPANT_ID,
                { name: "Alex", sortOrder: 5 },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "participant", householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID },
                transactions.spawned[0]
            );
        });

        it("refuses to rename to a name used by another participant", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(participantFixture());
            repository.existsWithName.mockResolvedValue(true);

            await expect(service.update(HOUSEHOLD_ID, PARTICIPANT_ID, { name: "Sam" })).rejects.toThrow(
                ParticipantNameAlreadyUsedException
            );
            expect(repository.existsWithName).toHaveBeenCalledWith(HOUSEHOLD_ID, "Sam", {
                excludeId: PARTICIPANT_ID,
                transaction: transactions.spawned[0]
            });
            expect(repository.update).not.toHaveBeenCalled();
        });

        it("throws NOT_FOUND without writing", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.update(HOUSEHOLD_ID, PARTICIPANT_ID, { name: "Sam" })).rejects.toThrow(
                ParticipantNotFoundException
            );
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });
    });

    describe("delete", () => {
        it("locks the participant, cascades to what other modules keep for it, soft-deletes it and publishes it", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(participantFixture());

            await service.delete(HOUSEHOLD_ID, PARTICIPANT_ID);

            const transaction = transactions.spawned[0];

            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(participantCascade.run).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, transaction);
            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, PARTICIPANT_ID, {
                transaction: transactions.spawned[0]
            });
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "deleted", entity: "participant", householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID },
                transactions.spawned[0]
            );
        });

        it("throws NOT_FOUND without deleting", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);

            await expect(service.delete(HOUSEHOLD_ID, PARTICIPANT_ID)).rejects.toThrow(ParticipantNotFoundException);
            expect(participantCascade.run).not.toHaveBeenCalled();
            expect(repository.softDelete).not.toHaveBeenCalled();
        });

        it("rolls back without publishing when the cascade fails", async () => {
            expect.hasAssertions();

            const failure = new Error("cascade failed");
            repository.findById.mockResolvedValue(participantFixture());
            participantCascade.run.mockRejectedValue(failure);

            await expect(service.delete(HOUSEHOLD_ID, PARTICIPANT_ID)).rejects.toBe(failure);
            expect(repository.softDelete).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });
    });
});
