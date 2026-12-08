import { arePropertiesDefined } from "@recursyve/nice-ts-utils";

import { transformToDomain } from "../../../../../../common/persistence/transform-to-domain";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { Participant } from "../../../domain/participant.domain";
import type { SequelizeParticipant } from "../models/participant.model";

export function sequelizeToParticipantDomain(model: SequelizeParticipant): Participant {
    if (!arePropertiesDefined(model, "householdId", "id", "name", "sortOrder")) {
        throw new UnableToTransformToDomainException("A participant row lacks a required column");
    }

    return transformToDomain(Participant, {
        householdId: model.householdId,
        id: model.id,
        name: model.name,
        sortOrder: model.sortOrder
    });
}
