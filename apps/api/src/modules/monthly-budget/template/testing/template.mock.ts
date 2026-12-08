import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { groceriesLineFixture, HOUSEHOLD_ID, rentLineFixture } from "../../shared/testing/monthly-budget-state.mock";
import { Template } from "../domain/template.domain";

export const TEMPLATE_ID = "019b0e2a-1a2b-7c3d-8e4f-5a6b7c8d9e0f";

/** The stored template of `HOUSEHOLD_ID` (version 3, rent and groceries lines), unless overridden. */
export function templateFixture(overrides: Partial<Template> = {}): Template {
    return transformToDomain(Template, {
        householdId: HOUSEHOLD_ID,
        id: TEMPLATE_ID,
        lines: [rentLineFixture(), groceriesLineFixture()],
        version: 3,
        ...overrides
    });
}
