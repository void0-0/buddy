import { DomainErrorCode } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** The lifecycle refusals of a budget month, as `@buddy/budget-core` names them. */
export type BudgetMonthLifecycleCode =
    | typeof DomainErrorCode.BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED
    | typeof DomainErrorCode.BUDGET_MONTH_ARCHIVED
    | typeof DomainErrorCode.BUDGET_MONTH_HAS_PAID_LINES;

const MESSAGES: Record<BudgetMonthLifecycleCode, string> = {
    [DomainErrorCode.BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED]:
        "Ticking the last unpaid line of a late budget month archives it: send confirmArchive: true to confirm",
    [DomainErrorCode.BUDGET_MONTH_ARCHIVED]: "The budget month is archived: it is read-only",
    [DomainErrorCode.BUDGET_MONTH_HAS_PAID_LINES]: "The budget month has paid lines: it cannot be regenerated"
};

/**
 * A change the lifecycle of the budget month refuses (409): an archived month is read-only, a month with a paid line
 * cannot be regenerated, and ticking the last unpaid line of a late month must be confirmed (it archives the month).
 */
export class BudgetMonthLifecycleException extends ConflictDomainException {
    constructor(code: BudgetMonthLifecycleCode) {
        super(code, MESSAGES[code]);
    }
}
