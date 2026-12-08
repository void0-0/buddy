import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { Income } from "../domain/income.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const PARTICIPANT_ID = "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70";

export const OTHER_PARTICIPANT_ID = "019b0e2a-a3b4-75c6-81d2-4d5e6f708192";

export const INCOME_ID = "019b0e2a-b4c5-76d7-82e3-5e6f708192a3";

/** A monthly income of `PARTICIPANT_ID` in the `HOUSEHOLD_ID` household for specs, unless overridden. */
export function incomeFixture(overrides: Partial<Income> = {}): Income {
    return transformToDomain(Income, {
        amountCents: 200_000,
        householdId: HOUSEHOLD_ID,
        id: INCOME_ID,
        name: "Salary",
        participantId: PARTICIPANT_ID,
        schedule: { kind: "first" },
        ...overrides
    });
}
