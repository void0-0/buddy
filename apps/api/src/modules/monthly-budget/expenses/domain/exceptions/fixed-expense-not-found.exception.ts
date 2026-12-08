import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The fixed expense does not exist, or belongs to another household. */
export class FixedExpenseNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The fixed expense does not exist in this household");
    }
}
