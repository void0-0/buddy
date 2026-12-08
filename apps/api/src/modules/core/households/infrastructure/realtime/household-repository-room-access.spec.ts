import { TZDate } from "@date-fns/tz";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { HouseholdRepository } from "../../application/repositories/household.repository";
import { HOUSEHOLD_ID, householdFixture } from "../../testing/household.mock";
import { HouseholdRepositoryRoomAccess } from "./household-repository-room-access";

describe("HouseholdRepositoryRoomAccess", () => {
    let access: HouseholdRepositoryRoomAccess;
    let repository: Mocked<HouseholdRepository>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(HouseholdRepositoryRoomAccess).compile();
        access = unit;
        repository = unitRef.get(HouseholdRepository);
    });

    it("lets a connection follow an active household", async () => {
        expect.hasAssertions();

        repository.findById.mockResolvedValue(householdFixture());

        await expect(access.canJoin(HOUSEHOLD_ID)).resolves.toBe(true);
    });

    it("lets a connection follow an archived household, consulted read-only", async () => {
        expect.hasAssertions();

        repository.findById.mockResolvedValue(
            householdFixture({ archivedAt: new TZDate(2026, 11, 1, "America/Toronto") })
        );

        await expect(access.canJoin(HOUSEHOLD_ID)).resolves.toBe(true);
    });

    it("refuses an unknown household", async () => {
        expect.hasAssertions();

        repository.findById.mockResolvedValue(null);

        await expect(access.canJoin(HOUSEHOLD_ID)).resolves.toBe(false);
    });
});
