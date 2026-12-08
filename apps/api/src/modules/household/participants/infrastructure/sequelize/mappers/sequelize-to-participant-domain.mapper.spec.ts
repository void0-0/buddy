import { describe, expect, it } from "vitest";

import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Participant } from "../../../domain/participant.domain";
import { HOUSEHOLD_ID, PARTICIPANT_ID, participantFixture } from "../../../testing/participant.mock";
import type { SequelizeParticipant } from "../models/participant.model";
import { sequelizeToParticipantDomain } from "./sequelize-to-participant-domain.mapper";

function row(values: Partial<SequelizeParticipant>): SequelizeParticipant {
    return values as SequelizeParticipant;
}

describe("sequelizeToParticipantDomain", () => {
    it("maps a participant row", () => {
        expect.hasAssertions();

        const participant = sequelizeToParticipantDomain(
            row({ householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID, name: "Alex", sortOrder: 0 })
        );

        expect(participant).toBeInstanceOf(Participant);
        expect(participant).toStrictEqual(participantFixture());
    });

    it("throws when a required column is missing", () => {
        expect.hasAssertions();

        expect(() => sequelizeToParticipantDomain(row({ householdId: HOUSEHOLD_ID, id: PARTICIPANT_ID }))).toThrow(
            UnableToTransformToDomainException
        );
    });
});
