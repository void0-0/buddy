import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** Another participant of the household already has this name (case-insensitive). */
export class ParticipantNameAlreadyUsedException extends ConflictDomainException {
    constructor() {
        super(DomainErrorCode.NAME_ALREADY_USED, "Another participant of the household already has this name");
    }
}
