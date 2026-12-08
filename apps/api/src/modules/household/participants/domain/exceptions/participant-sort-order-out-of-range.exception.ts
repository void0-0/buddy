import { DomainErrorCode, PARTICIPANT_SORT_ORDER_MAX } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The participant cannot go last: the `sortOrder` after the last participant would exceed its maximum. */
export class ParticipantSortOrderOutOfRangeException extends RuleViolationDomainException {
    constructor() {
        super(
            DomainErrorCode.SORT_ORDER_OUT_OF_RANGE,
            `The participant cannot go last: its sortOrder would exceed ${PARTICIPANT_SORT_ORDER_MAX}`
        );
    }
}
