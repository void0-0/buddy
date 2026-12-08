import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The account does not exist, or belongs to another household. */
export class AccountNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The account does not exist in this household");
    }
}
