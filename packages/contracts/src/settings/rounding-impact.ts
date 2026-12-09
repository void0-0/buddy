import { type } from "arktype";

import { amountTargetSchema, templateValidationErrorSchema } from "../monthly-budget/template-validation-error.js";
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

/**
 * An amount the rounding change rewrites, before and after. Incomes are rounded down and expenses up; the shares of a
 * line are spread again over the rounded expense (in units of the step, largest remainder), and the contributions of
 * a share over the rounded share, so a share or a contribution can also go down. `direction` is the direction of the
 * amount's kind.
 */
export const roundingImpactItemSchema = type({
    "+": "delete",
    afterCents: "number.integer",
    beforeCents: "number.integer",
    direction: roundingDirectionSchema,
    expenseName: "string | null",
    incomeName: "string | null",
    participantName: "string | null",
    target: amountTargetSchema
});

export type RoundingImpactItem = typeof roundingImpactItemSchema.infer;

/**
 * What changing the rounding does to one household's monthly budget: the amounts rewritten in the same transaction as
 * the setting (incomes, expenses, template shares and contributions; generated budget months are never touched), the
 * template validation errors the rewritten template has that it did not have before (`newErrors`, such as
 * contributions above a paycheck whose income was rounded down), and whether the template will be invalid once
 * rewritten (which blocks the next budget month generation).
 */
export const roundingImpactSchema = type({
    "+": "delete",
    changes: roundingImpactItemSchema.array(),
    directions: roundingDirectionsSchema,
    newErrors: templateValidationErrorSchema.array(),
    rounding: amountRoundingSchema,
    templateWillBeInvalid: "boolean"
});

export type RoundingImpact = typeof roundingImpactSchema.infer;

/**
 * `POST …/settings/rounding-impact` body (app, household or household module layer): the `amountRounding` value about
 * to be saved in the layer (`null` to inherit it).
 */
export const roundingImpactRequestSchema = type({
    "+": "delete",
    amountRounding: amountRoundingSchema.or("null")
});

export type RoundingImpactRequest = typeof roundingImpactRequestSchema.infer;

/**
 * `POST …/settings/rounding-impact` response: the effective rounding after the change, and the households whose
 * monthly budget rounding it changes (active households only, and for the app layer only those whose household and
 * module layers both inherit it), each with its rounding before the change and the impact.
 */
export const roundingImpactResponseSchema = type({
    "+": "delete",
    households: type({
        "+": "delete",
        effectiveBefore: amountRoundingSchema,
        householdId: entityIdSchema,
        householdName: "string",
        impact: roundingImpactSchema
    }).array(),
    rounding: amountRoundingSchema
});

export type RoundingImpactResponse = typeof roundingImpactResponseSchema.infer;
