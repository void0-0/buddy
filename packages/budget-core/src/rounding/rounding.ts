import type { AmountRounding, RoundingDirection, RoundingDirections } from "@buddy/contracts";

const ROUNDING_STEPS: Readonly<Record<AmountRounding, number>> = {
    dollar: 100,
    evenDollar: 200,
    exact: 1,
    multipleOf5: 500
};

/**
 * The direction a non-conforming amount is rounded to when a correction is suggested: an income down, to stay
 * prudent; an expense, a share or a contribution up.
 */
export const ROUNDING_DIRECTIONS: Readonly<RoundingDirections> = {
    contribution: "ceil",
    expense: "ceil",
    income: "floor",
    share: "ceil"
};

/** Whether an amount (in cents) is a multiple of the rounding step. */
export function isConforming(amountCents: number, rounding: AmountRounding): boolean {
    return amountCents % roundingStep(rounding) === 0;
}

/** The step, in cents, every amount must be a multiple of: 1, 100, 200 or 500. */
export function roundingStep(rounding: AmountRounding): number {
    return ROUNDING_STEPS[rounding];
}

/**
 * The closest conforming amount in the given direction: `floor` rounds down (incomes), `ceil` rounds up (everything
 * else). A conforming amount is returned unchanged. Negative amounts round the same way (`floor` towards minus
 * infinity).
 */
export function suggest(amountCents: number, rounding: AmountRounding, direction: RoundingDirection): number {
    const step = roundingStep(rounding);
    // Euclidean remainder, never negative, so a negative amount rounds the same way (floor towards minus infinity).
    const remainder = ((amountCents % step) + step) % step;
    if (remainder === 0) {
        return amountCents;
    }

    return direction === "floor" ? amountCents - remainder : amountCents - remainder + step;
}
