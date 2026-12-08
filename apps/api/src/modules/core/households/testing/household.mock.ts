import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { Household } from "../domain/household.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const OTHER_HOUSEHOLD_ID = "019b0e2a-4d5e-7f60-9b7c-8d9e0f1a2b3c";

/** A household for specs: active and named "Home" unless overridden. */
export function householdFixture(overrides: Partial<Pick<Household, "archivedAt" | "id" | "name">> = {}): Household {
    return transformToDomain(Household, { archivedAt: null, id: HOUSEHOLD_ID, name: "Home", ...overrides });
}
