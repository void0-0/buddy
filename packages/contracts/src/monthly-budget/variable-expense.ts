import { type } from "arktype";

import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";
import { dayOfMonthRuleSchema } from "../value-objects/day-of-month-rule.js";

/** A budgeted expense (groceries, gas...), optionally with a due day. */
export const variableExpenseSchema = type({
    "+": "delete",
    accountId: entityIdSchema,
    amountCents: centsSchema,
    dueDay: dayOfMonthRuleSchema.or("null"),
    householdId: entityIdSchema,
    id: entityIdSchema,
    name: nameSchema
});

export type VariableExpense = typeof variableExpenseSchema.infer;

/** `POST /api/households/:householdId/monthly-budget/variable-expenses` body. */
export const createVariableExpenseRequestSchema = type({
    "+": "delete",
    accountId: entityIdSchema,
    amountCents: centsSchema,
    "dueDay?": dayOfMonthRuleSchema.or("null"),
    name: nameSchema
});

export type CreateVariableExpenseRequest = typeof createVariableExpenseRequestSchema.infer;

/** `PATCH /api/households/:householdId/monthly-budget/variable-expenses/:id` body: only the given fields change. */
export const updateVariableExpenseRequestSchema = type({
    "+": "delete",
    "accountId?": entityIdSchema,
    "amountCents?": centsSchema,
    "dueDay?": dayOfMonthRuleSchema.or("null"),
    "name?": nameSchema
});

export type UpdateVariableExpenseRequest = typeof updateVariableExpenseRequestSchema.infer;
