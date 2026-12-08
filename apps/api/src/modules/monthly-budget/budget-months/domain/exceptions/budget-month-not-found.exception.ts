import { NotFoundDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** No budget month is generated for this month in the household. */
export class BudgetMonthNotFoundException extends NotFoundDomainException {
    constructor() {
        super(undefined, "No budget month is generated for this month in this household");
    }
}
