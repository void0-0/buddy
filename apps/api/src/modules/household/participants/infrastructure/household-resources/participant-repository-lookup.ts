import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { ParticipantReference } from "../../../../../common/household-resources/household-resource-references";
import { ParticipantLookup } from "../../../../../common/household-resources/participant-lookup";
import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import { ParticipantRepository } from "../../application/repositories/participant.repository";
import type { Participant } from "../../domain/participant.domain";

/** {@link ParticipantLookup} adapter on the participants repository: what other modules may read of a participant. */
@Injectable()
export class ParticipantRepositoryLookup extends ParticipantLookup {
    constructor(private readonly participantRepository: ParticipantRepository) {
        super();
    }

    public async find(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<ParticipantReference | null> {
        const participant = await this.participantRepository.findById(householdId, id, options);
        return isDefined(participant) ? toReference(participant) : null;
    }

    public async list(householdId: EntityId, options?: RepositoryOptions): Promise<ParticipantReference[]> {
        const participants = await this.participantRepository.findAllByHouseholdId(householdId, options);
        return participants.map(toReference);
    }
}

function toReference(participant: Participant): ParticipantReference {
    return { id: participant.id, name: participant.name, sortOrder: participant.sortOrder };
}
