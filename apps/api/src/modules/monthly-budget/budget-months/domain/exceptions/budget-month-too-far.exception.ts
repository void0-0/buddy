import { DomainErrorCode } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** A budget month can only be generated for a past month, the current month or the next month. */
export class BudgetMonthTooFarException extends RuleViolationDomainException {
    constructor() {
        super(
            DomainErrorCode.BUDGET_MONTH_TOO_FAR,
            "A budget month can only be generated for a past month, the current month or the next month"
        );
    }
}
