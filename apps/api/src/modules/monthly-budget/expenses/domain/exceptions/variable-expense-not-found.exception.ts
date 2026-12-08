import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The variable expense does not exist, or belongs to another household. */
export class VariableExpenseNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The variable expense does not exist in this household");
    }
}
