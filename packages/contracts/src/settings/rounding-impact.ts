import { type } from "arktype";

import { amountTargetSchema } from "../monthly-budget/template-validation-error.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { amountRoundingSchema, roundingDirectionSchema } from "../value-objects/amount-rounding.js";

/** The rounding direction of each kind of amount: incomes are rounded down (prudent), everything else up. */
export const roundingDirectionsSchema = type({
    "+": "delete",
    contribution: roundingDirectionSchema,
    expense: roundingDirectionSchema,
    income: roundingDirectionSchema,
    share: roundingDirectionSchema
});

export type RoundingDirections = typeof roundingDirectionsSchema.infer;

/** An amount that will no longer conform to the new rounding, with the correction suggested in its direction. */
export const roundingImpactItemSchema = type({
    "+": "delete",
    amountCents: "number.integer",
    direction: roundingDirectionSchema,
    expenseName: "string | null",
    incomeName: "string | null",
    participantName: "string | null",
    suggestedCents: "number.integer",
    target: amountTargetSchema
});

export type RoundingImpactItem = typeof roundingImpactItemSchema.infer;

/**
 * What changing the rounding does to one household's monthly budget. Existing data is never rewritten: each listed
 * amount becomes an `AMOUNT_NOT_ROUNDED` template validation error, and `templateWillBeInvalid` says whether the
 * template will be invalid (which blocks the next budget month generation).
 */
export const roundingImpactSchema = type({
    "+": "delete",
    directions: roundingDirectionsSchema,
    items: roundingImpactItemSchema.array(),
    rounding: amountRoundingSchema,
    templateWillBeInvalid: "boolean"
});

export type RoundingImpact = typeof roundingImpactSchema.infer;

/**
 * `POST /api/settings/:scope/rounding-impact` body: the `amountRounding` value about to be saved in the scope (`null`
 * to inherit it).
 */
export const roundingImpactRequestSchema = type({
    "+": "delete",
    amountRounding: amountRoundingSchema.or("null")
});

export type RoundingImpactRequest = typeof roundingImpactRequestSchema.infer;

/** `POST /api/settings/:scope/rounding-impact` response: the effective rounding after the change, per household. */
export const roundingImpactResponseSchema = type({
    "+": "delete",
    households: type({
        "+": "delete",
        householdId: entityIdSchema,
        householdName: "string",
        impact: roundingImpactSchema
    }).array(),
    rounding: amountRoundingSchema
});

export type RoundingImpactResponse = typeof roundingImpactResponseSchema.infer;
