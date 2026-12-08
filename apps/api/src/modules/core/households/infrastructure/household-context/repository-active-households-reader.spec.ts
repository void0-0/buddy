import { TestBed } from "@suites/unit";
import { describe, expect, it } from "vitest";

import { HouseholdRepository } from "../../application/repositories/household.repository";
import { householdFixture } from "../../testing/household.mock";
import { RepositoryActiveHouseholdsReader } from "./repository-active-households-reader";

describe("RepositoryActiveHouseholdsReader", () => {
    it("lists the ids of the active households", async () => {
        expect.hasAssertions();

        const { unit, unitRef } = await TestBed.solitary(RepositoryActiveHouseholdsReader).compile();
        const repository = unitRef.get(HouseholdRepository);
        repository.findAllActive.mockResolvedValue([householdFixture()]);

        await expect(unit.listActiveIds()).resolves.toStrictEqual([householdFixture().id]);
    });
});
