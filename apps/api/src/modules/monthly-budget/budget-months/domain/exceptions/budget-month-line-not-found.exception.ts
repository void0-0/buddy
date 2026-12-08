import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The line is not a line of this budget month. */
export class BudgetMonthLineNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "The line does not exist in this budget month");
    }
}
