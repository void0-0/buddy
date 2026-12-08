import { type } from "arktype";

import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { isoDateTimeSchema } from "../primitives/iso-date-time.js";
import { isoDateSchema } from "../primitives/iso-date.js";
import { monthSchema } from "../primitives/month.js";

/**
 * The state of a budget month: `open` (current or future month, even fully paid), `late` (past month with at least
 * one unpaid line) or `archived` (past month with every line paid: read-only).
 */
export const BUDGET_MONTH_STATUSES = ["open", "late", "archived"] as const;

export const budgetMonthStatusSchema = type.enumerated(...BUDGET_MONTH_STATUSES);

export type BudgetMonthStatus = typeof budgetMonthStatusSchema.infer;

/** A transfer to make from a paycheck: a denormalized snapshot of a template contribution. */
export const budgetMonthLineSchema = type({
    "+": "delete",
    accountName: "string",
    amountCents: centsSchema,
    dueDate: isoDateSchema.or("null"),
    expenseName: "string",
    id: entityIdSchema,
    paid: "boolean",
    paidAt: isoDateTimeSchema.or("null"),
    sortOrder: "number.integer >= 0"
});

export type BudgetMonthLine = typeof budgetMonthLineSchema.infer;

/** A real paycheck of the month, with the transfers it funds. A surplus paycheck (third biweekly) has none. */
export const budgetMonthPaycheckSchema = type({
    "+": "delete",
    amountCents: centsSchema,
    date: isoDateSchema,
    id: entityIdSchema,
    incomeName: "string",
    isSurplus: "boolean",
    lines: budgetMonthLineSchema.array(),
    participantName: "string",
    sortOrder: "number.integer >= 0"
});

export type BudgetMonthPaycheck = typeof budgetMonthPaycheckSchema.infer;

/** An item of the `GET /api/households/:householdId/monthly-budget/months` response. */
export const budgetMonthSummarySchema = type({
    "+": "delete",
    archivedAt: isoDateTimeSchema.or("null"),
    generatedAt: isoDateTimeSchema,
    id: entityIdSchema,
    lineCount: "number.integer >= 0",
    month: monthSchema,
    paidLineCount: "number.integer >= 0",
    status: budgetMonthStatusSchema
});

export type BudgetMonthSummary = typeof budgetMonthSummarySchema.infer;

/**
 * `GET /api/households/:householdId/monthly-budget/months` response: the generated budget months, oldest first, and the
 * one the Months page shows by default (`@buddy/budget-core` `defaultBudgetMonth` on the API's today, in its `TZ`), or
 * `null` when there is none.
 */
export const budgetMonthListResponseSchema = type({
    "+": "delete",
    defaultMonth: monthSchema.or("null"),
    months: budgetMonthSummarySchema.array()
});

export type BudgetMonthListResponse = typeof budgetMonthListResponseSchema.infer;

/**
 * `GET /api/households/:householdId/monthly-budget/months/:month` response, also returned by `generate` and by a
 * line update. Paychecks are sorted by date.
 */
export const budgetMonthDetailSchema = type({
    "+": "delete",
    archivedAt: isoDateTimeSchema.or("null"),
    canRegenerate: "boolean",
    generatedAt: isoDateTimeSchema,
    householdId: entityIdSchema,
    id: entityIdSchema,
    month: monthSchema,
    paychecks: budgetMonthPaycheckSchema.array(),
    status: budgetMonthStatusSchema
});

export type BudgetMonthDetail = typeof budgetMonthDetailSchema.infer;

/**
 * `PATCH /api/households/:householdId/monthly-budget/months/:month/lines/:id` body. Ticking the last unpaid line of a
 * late month archives it, and requires `confirmArchive: true` (otherwise `BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED`).
 */
export const updateBudgetMonthLineRequestSchema = type({
    "+": "delete",
    "confirmArchive?": "boolean",
    paid: "boolean"
});

export type UpdateBudgetMonthLineRequest = typeof updateBudgetMonthLineRequestSchema.infer;
