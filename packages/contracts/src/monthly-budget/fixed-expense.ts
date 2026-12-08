import { type } from "arktype";

import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";
import { dayOfMonthRuleSchema } from "../value-objects/day-of-month-rule.js";

/** An expense with a due day every month (rent, insurance...). */
export const fixedExpenseSchema = type({
    "+": "delete",
    accountId: entityIdSchema,
    amountCents: centsSchema,
    dueDay: dayOfMonthRuleSchema,
    householdId: entityIdSchema,
    id: entityIdSchema,
    name: nameSchema
});

export type FixedExpense = typeof fixedExpenseSchema.infer;

/** `POST /api/households/:householdId/monthly-budget/fixed-expenses` body. */
export const createFixedExpenseRequestSchema = type({
    "+": "delete",
    accountId: entityIdSchema,
    amountCents: centsSchema,
    dueDay: dayOfMonthRuleSchema,
    name: nameSchema
});

export type CreateFixedExpenseRequest = typeof createFixedExpenseRequestSchema.infer;

/** `PATCH /api/households/:householdId/monthly-budget/fixed-expenses/:id` body: only the given fields change. */
export const updateFixedExpenseRequestSchema = type({
    "+": "delete",
    "accountId?": entityIdSchema,
    "amountCents?": centsSchema,
    "dueDay?": dayOfMonthRuleSchema,
    "name?": nameSchema
});

export type UpdateFixedExpenseRequest = typeof updateFixedExpenseRequestSchema.infer;
