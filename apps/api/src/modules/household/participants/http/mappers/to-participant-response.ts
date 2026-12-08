import type { Participant as ParticipantResponse } from "@buddy/contracts";

import type { Participant } from "../../domain/participant.domain";

export function toParticipantResponse(participant: Participant): ParticipantResponse {
    return {
        householdId: participant.householdId,
        id: participant.id,
        name: participant.name,
        sortOrder: participant.sortOrder
    };
}
