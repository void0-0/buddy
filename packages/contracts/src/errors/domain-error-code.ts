import { type } from "arktype";

/**
 * Codes of the domain errors. The API answers a refused operation with one of them, and the web app localizes its
 * messages from them. The `TEMPLATE_*` codes and `AMOUNT_NOT_ROUNDED` are also the template validation codes produced
 * by `@buddy/budget-core`.
 */
export const DomainErrorCode = {
    /** An account cannot be deleted while an expense still transfers money to it. */
    ACCOUNT_IN_USE: "ACCOUNT_IN_USE",
    /** An amount is not a multiple of the effective rounding step. */
    AMOUNT_NOT_ROUNDED: "AMOUNT_NOT_ROUNDED",
    /** Ticking the last unpaid line of a late budget month archives it, which must be confirmed. */
    BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED: "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED",
    /** A line of an archived budget month cannot change, and an archived budget month cannot be regenerated. */
    BUDGET_MONTH_ARCHIVED: "BUDGET_MONTH_ARCHIVED",
    /** A budget month with at least one paid line cannot be regenerated. */
    BUDGET_MONTH_HAS_PAID_LINES: "BUDGET_MONTH_HAS_PAID_LINES",
    /** A budget month can only be generated for a past month, the current month or the next month. */
    BUDGET_MONTH_TOO_FAR: "BUDGET_MONTH_TOO_FAR",
    /** Concurrent requests kept conflicting on the same data (deadlocks) even after retries: try again. */
    CONCURRENT_UPDATE: "CONCURRENT_UPDATE",
    /** An archived household is read-only. */
    HOUSEHOLD_ARCHIVED: "HOUSEHOLD_ARCHIVED",
    /** No household exists yet: the setup must be completed first. */
    HOUSEHOLD_SETUP_REQUIRED: "HOUSEHOLD_SETUP_REQUIRED",
    /** At least one household must stay active. */
    LAST_ACTIVE_HOUSEHOLD: "LAST_ACTIVE_HOUSEHOLD",
    /** The name is already used by another resource of the same kind in the household (case-insensitive). */
    NAME_ALREADY_USED: "NAME_ALREADY_USED",
    /** The requested resource does not exist (or does not belong to the household of the route). */
    NOT_FOUND: "NOT_FOUND",
    /** Another request changed the same setting at the same time: reload the settings and try again. */
    SETTING_CONCURRENT_UPDATE: "SETTING_CONCURRENT_UPDATE",
    /** A `sortOrder` would exceed its maximum: the list cannot grow at its end any more. */
    SORT_ORDER_OUT_OF_RANGE: "SORT_ORDER_OUT_OF_RANGE",
    /** A contribution is negative. */
    TEMPLATE_CONTRIBUTION_NEGATIVE: "TEMPLATE_CONTRIBUTION_NEGATIVE",
    /** A line holds two contributions for the same paycheck occurrence. */
    TEMPLATE_DUPLICATE_CONTRIBUTION: "TEMPLATE_DUPLICATE_CONTRIBUTION",
    /** Two lines plan the same expense. */
    TEMPLATE_DUPLICATE_LINE: "TEMPLATE_DUPLICATE_LINE",
    /** A line holds two shares for the same participant. */
    TEMPLATE_DUPLICATE_SHARE: "TEMPLATE_DUPLICATE_SHARE",
    /** The template is invalid, so the budget month cannot be generated. */
    TEMPLATE_INVALID: "TEMPLATE_INVALID",
    /** The sum of a line's shares differs from the expense amount. */
    TEMPLATE_LINE_SHARES_MISMATCH: "TEMPLATE_LINE_SHARES_MISMATCH",
    /** An expense has no template line. */
    TEMPLATE_MISSING_LINE: "TEMPLATE_MISSING_LINE",
    /** The contributions taken from a paycheck occurrence exceed its amount. */
    TEMPLATE_PAYCHECK_OVERALLOCATED: "TEMPLATE_PAYCHECK_OVERALLOCATED",
    /** The sum of a participant's contributions to a line differs from the participant's share. */
    TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH: "TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH",
    /** A line refers to an expense that does not exist. */
    TEMPLATE_UNKNOWN_EXPENSE: "TEMPLATE_UNKNOWN_EXPENSE",
    /** An expense refers to an account that does not exist. */
    TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT: "TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT",
    /** A contribution refers to an income that does not exist. */
    TEMPLATE_UNKNOWN_INCOME: "TEMPLATE_UNKNOWN_INCOME",
    /** An income refers to a participant that does not exist. */
    TEMPLATE_UNKNOWN_INCOME_PARTICIPANT: "TEMPLATE_UNKNOWN_INCOME_PARTICIPANT",
    /** A contribution refers to a paycheck occurrence its income does not have (occurrence 1 of a monthly income). */
    TEMPLATE_UNKNOWN_OCCURRENCE: "TEMPLATE_UNKNOWN_OCCURRENCE",
    /** A share refers to a participant that does not exist. */
    TEMPLATE_UNKNOWN_PARTICIPANT: "TEMPLATE_UNKNOWN_PARTICIPANT",
    /**
     * A template update refers to lines, participants, incomes or paycheck occurrences the template does not have, or
     * lists one of them twice.
     */
    TEMPLATE_UPDATE_INVALID: "TEMPLATE_UPDATE_INVALID",
    /** The template was changed since it was read: its `version` is stale. */
    TEMPLATE_VERSION_CONFLICT: "TEMPLATE_VERSION_CONFLICT",
    /** The request refers to an account that does not exist in the household (or is deleted). */
    UNKNOWN_ACCOUNT: "UNKNOWN_ACCOUNT",
    /** The request refers to a participant that does not exist in the household (or is deleted). */
    UNKNOWN_PARTICIPANT: "UNKNOWN_PARTICIPANT"
} as const;

export type DomainErrorCode = (typeof DomainErrorCode)[keyof typeof DomainErrorCode];

export const domainErrorCodeSchema = type.enumerated(...Object.values(DomainErrorCode));

/** Body of an error response caused by a domain rule. */
export const domainErrorResponseSchema = type({
    "+": "delete",
    code: domainErrorCodeSchema,
    message: "string"
});

export type DomainErrorResponse = typeof domainErrorResponseSchema.infer;
