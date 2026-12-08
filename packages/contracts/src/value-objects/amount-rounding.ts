import { type } from "arktype";

/**
 * The amount rounding rules, from the most to the least precise. Every amount of the monthly budget must be a multiple
 * of the rule's step: `exact` 1 cent (the default), `dollar` 100, `evenDollar` 200, `multipleOf5` 500.
 */
export const AMOUNT_ROUNDINGS = ["exact", "dollar", "evenDollar", "multipleOf5"] as const;

export const amountRoundingSchema = type.enumerated(...AMOUNT_ROUNDINGS);

export type AmountRounding = typeof amountRoundingSchema.infer;

/** Which way a non-conforming amount is rounded when a correction is suggested. */
export const ROUNDING_DIRECTIONS = ["floor", "ceil"] as const;

export const roundingDirectionSchema = type.enumerated(...ROUNDING_DIRECTIONS);

export type RoundingDirection = typeof roundingDirectionSchema.infer;
