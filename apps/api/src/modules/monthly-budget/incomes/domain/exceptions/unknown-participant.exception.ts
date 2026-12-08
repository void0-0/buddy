import { DomainErrorCode } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/**
 * The `participantId` of an income is not a participant of the household (unknown, deleted, or of another household).
 * A rule violation (422) rather than a 404: the resource of the route exists, the request refers to a wrong one.
 */
export class UnknownParticipantException extends RuleViolationDomainException {
    constructor() {
        super(DomainErrorCode.UNKNOWN_PARTICIPANT, "The participant does not exist in this household");
    }
}
