import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { Participant } from "../domain/participant.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const PARTICIPANT_ID = "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70";

/** A participant of the `HOUSEHOLD_ID` household for specs, unless overridden. */
export function participantFixture(overrides: Partial<Participant> = {}): Participant {
    return transformToDomain(Participant, {
        householdId: HOUSEHOLD_ID,
        id: PARTICIPANT_ID,
        name: "Alex",
        sortOrder: 0,
        ...overrides
    });
}
