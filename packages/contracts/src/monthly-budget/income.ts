import { type } from "arktype";

import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";
import { incomeScheduleSchema } from "../value-objects/income-schedule.js";

/** A recurring income of a participant: the amount of one paycheck and when it is paid. */
export const incomeSchema = type({
    "+": "delete",
    amountCents: centsSchema,
    householdId: entityIdSchema,
    id: entityIdSchema,
    name: nameSchema,
    participantId: entityIdSchema,
    schedule: incomeScheduleSchema
});

export type Income = typeof incomeSchema.infer;

/** `POST /api/households/:householdId/monthly-budget/incomes` body. */
export const createIncomeRequestSchema = type({
    "+": "delete",
    amountCents: centsSchema,
    name: nameSchema,
    participantId: entityIdSchema,
    schedule: incomeScheduleSchema
});

export type CreateIncomeRequest = typeof createIncomeRequestSchema.infer;

/** `PATCH /api/households/:householdId/monthly-budget/incomes/:id` body: only the given fields change. */
export const updateIncomeRequestSchema = type({
    "+": "delete",
    "amountCents?": centsSchema,
    "name?": nameSchema,
    "participantId?": entityIdSchema,
    "schedule?": incomeScheduleSchema
});

export type UpdateIncomeRequest = typeof updateIncomeRequestSchema.infer;
