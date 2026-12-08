import { TZDate } from "@date-fns/tz";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { HouseholdAccess } from "../../../../../common/household-context/household-context";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { MockDatabaseTransactions } from "../../../../../common/transactions/database-transactions.mock";
import { HouseholdArchivedException } from "../../domain/exceptions/household-archived.exception";
import { HouseholdNotFoundException } from "../../domain/exceptions/household-not-found.exception";
import { HouseholdSetupRequiredException } from "../../domain/exceptions/household-setup-required.exception";
import { HOUSEHOLD_ID, householdFixture } from "../../testing/household.mock";
import { HouseholdRepository } from "../repositories/household.repository";
import { HouseholdContextService } from "./household-context.service";

const ARCHIVED_AT = new TZDate(2026, 11, 1, "America/Toronto");

describe("HouseholdContextService", () => {
    let service: HouseholdContextService;
    let repository: Mocked<HouseholdRepository>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(HouseholdContextService).compile();
        service = unit;
        repository = unitRef.get(HouseholdRepository);
    });

    describe("assertSetupDone", () => {
        it("throws HOUSEHOLD_SETUP_REQUIRED while no household exists", async () => {
            expect.hasAssertions();

            repository.count.mockResolvedValue(0);

            await expect(service.assertSetupDone()).rejects.toThrow(HouseholdSetupRequiredException);
        });

        it("passes once a household exists", async () => {
            expect.hasAssertions();

            repository.count.mockResolvedValue(1);

            await expect(service.assertSetupDone()).resolves.toBeUndefined();
        });
    });

    describe("resolve", () => {
        it("returns the context of an active household for a write", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture());

            await expect(service.resolve(HOUSEHOLD_ID, HouseholdAccess.Write)).resolves.toStrictEqual({
                archived: false,
                id: HOUSEHOLD_ID
            });
        });

        it("allows a read on an archived household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture({ archivedAt: ARCHIVED_AT }));

            await expect(service.resolve(HOUSEHOLD_ID, HouseholdAccess.Read)).resolves.toStrictEqual({
                archived: true,
                id: HOUSEHOLD_ID
            });
        });

        it("refuses a write on an archived household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture({ archivedAt: ARCHIVED_AT }));

            await expect(service.resolve(HOUSEHOLD_ID, HouseholdAccess.Write)).rejects.toThrow(
                HouseholdArchivedException
            );
        });

        it("throws HOUSEHOLD_SETUP_REQUIRED while no household exists", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);
            repository.count.mockResolvedValue(0);

            await expect(service.resolve(HOUSEHOLD_ID, HouseholdAccess.Read)).rejects.toThrow(
                HouseholdSetupRequiredException
            );
        });

        it("throws NOT_FOUND for an unknown household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(null);
            repository.count.mockResolvedValue(2);

            await expect(service.resolve(HOUSEHOLD_ID, HouseholdAccess.Read)).rejects.toThrow(
                HouseholdNotFoundException
            );
        });
    });

    describe("lockWritable", () => {
        it("share-locks an active household in the transaction", async () => {
            expect.hasAssertions();

            const transaction = new MockDatabaseTransactions();
            repository.findById.mockResolvedValue(householdFixture());

            await service.lockWritable(HOUSEHOLD_ID, transaction);

            expect(repository.findById).toHaveBeenCalledWith(HOUSEHOLD_ID, { lock: RowLock.Share, transaction });
        });

        it("refuses an archived household", async () => {
            expect.hasAssertions();

            repository.findById.mockResolvedValue(householdFixture({ archivedAt: ARCHIVED_AT }));

            await expect(service.lockWritable(HOUSEHOLD_ID, new MockDatabaseTransactions())).rejects.toThrow(
                HouseholdArchivedException
            );
        });
    });
});
