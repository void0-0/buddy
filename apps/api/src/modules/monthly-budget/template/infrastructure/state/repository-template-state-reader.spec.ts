import { TestBed } from "@suites/unit";
import { describe, expect, it } from "vitest";

import { HOUSEHOLD_ID } from "../../../shared/testing/monthly-budget-state.mock";
import { TemplateRepository } from "../../application/repositories/template.repository";
import { templateFixture } from "../../testing/template.mock";
import { RepositoryTemplateStateReader } from "./repository-template-state-reader";

describe("RepositoryTemplateStateReader", () => {
    it("reads the stored template lines", async () => {
        expect.hasAssertions();

        const { unit, unitRef } = await TestBed.solitary(RepositoryTemplateStateReader).compile();
        unitRef.get(TemplateRepository).findByHouseholdId.mockResolvedValue(templateFixture());

        await expect(unit.read(HOUSEHOLD_ID)).resolves.toStrictEqual({ lines: templateFixture().lines });
    });

    it("has no lines without a template", async () => {
        expect.hasAssertions();

        const { unit, unitRef } = await TestBed.solitary(RepositoryTemplateStateReader).compile();
        unitRef.get(TemplateRepository).findByHouseholdId.mockResolvedValue(null);

        await expect(unit.read(HOUSEHOLD_ID)).resolves.toStrictEqual({ lines: [] });
    });
});
