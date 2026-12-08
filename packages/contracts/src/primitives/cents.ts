import { type } from "arktype";

/**
 * A money amount: an integer number of cents, never negative. Every amount in Buddy uses it; there is no
 * floating-point money.
 */
export const centsSchema = type("0 <= number.integer <= 9007199254740991");

export type Cents = typeof centsSchema.infer;
