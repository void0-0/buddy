import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The participant does not exist, or belongs to another household. */
export class ParticipantNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The participant does not exist in this household");
    }
}
