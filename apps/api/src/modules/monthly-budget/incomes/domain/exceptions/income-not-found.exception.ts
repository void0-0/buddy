import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The income does not exist, or belongs to another household. */
export class IncomeNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The income does not exist in this household");
    }
}
