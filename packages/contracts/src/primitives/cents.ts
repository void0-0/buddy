import { type } from "arktype";

/**
 * The largest amount Buddy accepts: one billion dollars, in cents. It is a multiple of every rounding step (1, 100,
 * 200, 500 cents), so the correction suggested for any valid amount, rounded up, is still a valid amount; and it stays
 * far below `Number.MAX_SAFE_INTEGER`, so sums of amounts stay exact.
 */
export const CENTS_MAX = 100_000_000_000;

/**
 * A money amount: an integer number of cents, never negative, at most {@link CENTS_MAX}. Every amount in Buddy uses it;
 * there is no floating-point money.
 */
export const centsSchema = type.number.atLeast(0).atMost(CENTS_MAX).divisibleBy(1);

export type Cents = typeof centsSchema.infer;
