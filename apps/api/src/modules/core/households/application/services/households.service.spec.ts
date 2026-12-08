import { TZDate } from "@date-fns/tz";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { Clock } from "../../../../../common/clock/clock";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { HouseholdArchivedException } from "../../domain/exceptions/household-archived.exception";
import { HouseholdNotFoundException } from "../../domain/exceptions/household-not-found.exception";
import { HouseholdSetupRequiredException } from "../../domain/exceptions/household-setup-required.exception";
import { LastActiveHouseholdException } from "../../domain/exceptions/last-active-household.exception";
import { HOUSEHOLD_ID, householdFixture, OTHER_HOUSEHOLD_ID } from "../../testing/household.mock";
import { HouseholdRepository } from "../repositories/household.repository";
import { HouseholdContextService } from "./household-context.service";
import { HouseholdsService } from "./households.service";

const NOW = new TZDate(2026, 11, 8, 10, 0, "America/Toronto");

describe("HouseholdsService", () => {
    let service: HouseholdsService;
    let repository: Mocked<HouseholdRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;
    let cascade: Mocked<HouseholdDeletionCascade>;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.sociable(HouseholdsService)
            .expose(HouseholdContextService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .mock(Clock)
            .final({ now: () => NOW })
            .mock(IdGenerator)
            .final({ generate: () => HOUSEHOLD_ID })
            .compile();
        service = unit;
        repository = unitRef.get(HouseholdRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
        cascade = unitRef.get(HouseholdDeletionCascade);
    });

    describe("setupStatus", () => {
        it("requires the setup while no household exists", async () => {
            expect.hasAssertions();

            repository.count.mockResolvedValue(0);

            await expect(service.setupStatus()).resolves.toStrictEqual({ setupRequired: true });
        });

        it("reports the setup done once a household exists", async () => {
            expect.hasAssertions();

            repository.count.mockResolvedValue(1);

            await expect(service.setupStatus()).resolves.toStrictEqual({ setupRequired: false });
        });
    });

    describe("create", () => {
        it("creates the household with a generated id and publishes it after the commit", async () => {
            expect.hasAssertions();

            const created = householdFixture();
            repository.create.mockResolvedValue(created);

            await expect(service.create({ name: "Home" })).resolves.toBe(created);

            const transaction = transactions.spawned[0];

            expect(repository.create).toHaveBeenCalledWith({ id: HOUSEHOLD_ID, name: "Home" }, { transaction });
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "created", entity: "household", id: HOUSEHOLD_ID },
                transaction
            );
            expect(transaction?.committed).toBe(true);
        });
    });

    describe("get", () => {
        it("returns the household", async () => {
            expect.hasAssertions();

            const household = householdFixture();
            repository.findById.mockResolvedValue(household);

            await expect(service.get(HOUSEHOLD_ID)).resolves.toBe(household);
        });

        it("throws HOUSEHOLD_SETUP_REQUIRED while no household exists", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);
            repository.count.mockResolvedValue(0);

            await expect(service.get(HOUSEHOLD_ID)).rejects.toThrow(HouseholdSetupRequiredException);
        });

        it("throws NOT_FOUND for an unknown household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);
            repository.count.mockResolvedValue(2);

            await expect(service.get(HOUSEHOLD_ID)).rejects.toThrow(HouseholdNotFoundException);
        });
    });

    describe("rename", () => {
        it("renames an active household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture());

            await expect(service.rename(HOUSEHOLD_ID, { name: "Cottage" })).resolves.toMatchObject({
                name: "Cottage"
            });
            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Update,
                transaction: transactions.spawned[0]
            });
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                { name: "Cottage" },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "household", id: HOUSEHOLD_ID },
                transactions.spawned[0]
            );
        });

        it("refuses to rename an archived household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture({ archivedAt: NOW }));

            await expect(service.rename(HOUSEHOLD_ID, { name: "Cottage" })).rejects.toThrow(HouseholdArchivedException);
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });
    });

    describe("archive", () => {
        it("archives a household while another one stays active, locking them in one read", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([
                householdFixture(),
                householdFixture({ id: OTHER_HOUSEHOLD_ID })
            ]);

            await expect(service.archive(HOUSEHOLD_ID)).resolves.toMatchObject({ archivedAt: NOW });

            const transaction = transactions.spawned[0];

            expect(repository.findAllActiveOrWithId).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Update,
                transaction
            });
            expect(repository.update).toHaveBeenCalledWith(HOUSEHOLD_ID, { archivedAt: NOW }, { transaction });
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "household", id: HOUSEHOLD_ID },
                transaction
            );
        });

        it("refuses to archive the last active household", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([householdFixture()]);

            await expect(service.archive(HOUSEHOLD_ID)).rejects.toThrow(LastActiveHouseholdException);
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("changes nothing on an archived household, without an event", async () => {
            expect.hasAssertions();

            const archivedAt = new TZDate(2026, 11, 1, "America/Toronto");
            repository.findAllActiveOrWithId.mockResolvedValue([householdFixture({ archivedAt })]);

            await expect(service.archive(HOUSEHOLD_ID)).resolves.toMatchObject({ archivedAt });
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("throws NOT_FOUND for an unknown household", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([householdFixture({ id: OTHER_HOUSEHOLD_ID })]);
            repository.findById.mockResolvedValue(null);
            repository.count.mockResolvedValue(1);

            await expect(service.archive(HOUSEHOLD_ID)).rejects.toThrow(HouseholdNotFoundException);
        });
    });

    describe("unarchive", () => {
        it("unarchives an archived household under lock", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture({ archivedAt: NOW }));

            await expect(service.unarchive(HOUSEHOLD_ID)).resolves.toMatchObject({ archivedAt: null });
            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, {
                lock: RowLock.Update,
                transaction: transactions.spawned[0]
            });
            expect(repository.update).toHaveBeenCalledWith(
                HOUSEHOLD_ID,
                { archivedAt: null },
                { transaction: transactions.spawned[0] }
            );
            expect(publisher.publish).toHaveBeenCalledTimes(1);
        });

        it("changes nothing for an active household, without an event", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture());

            await expect(service.unarchive(HOUSEHOLD_ID)).resolves.toMatchObject({ archivedAt: null });
            expect(repository.update).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });
    });

    describe("delete", () => {
        it("soft-deletes the household and its resources, and notifies the app and household rooms", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([
                householdFixture(),
                householdFixture({ id: OTHER_HOUSEHOLD_ID })
            ]);

            await service.delete(HOUSEHOLD_ID);

            const transaction = transactions.spawned[0];

            expect(cascade.run).toHaveBeenCalledWith(HOUSEHOLD_ID, transaction);
            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction });
            expect(publisher.publish.mock.calls).toStrictEqual([
                [{ action: "deleted", entity: "household", id: HOUSEHOLD_ID }, transaction],
                [{ action: "deleted", entity: "household", householdId: HOUSEHOLD_ID, id: HOUSEHOLD_ID }, transaction]
            ]);
        });

        it("deletes an archived household", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([
                householdFixture({ archivedAt: NOW }),
                householdFixture({ id: OTHER_HOUSEHOLD_ID })
            ]);

            await service.delete(HOUSEHOLD_ID);

            expect(repository.softDelete).toHaveBeenCalledWith(HOUSEHOLD_ID, { transaction: transactions.spawned[0] });
        });

        it("refuses to delete the last active household", async () => {
            expect.hasAssertions();

            repository.findAllActiveOrWithId.mockResolvedValue([householdFixture()]);

            await expect(service.delete(HOUSEHOLD_ID)).rejects.toThrow(LastActiveHouseholdException);
            expect(cascade.run).not.toHaveBeenCalled();
            expect(repository.softDelete).not.toHaveBeenCalled();
        });
    });
});
