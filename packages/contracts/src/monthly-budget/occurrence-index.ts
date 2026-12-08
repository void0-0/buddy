import { type } from "arktype";

/**
 * Which paycheck of an income a template contribution is taken from. The template plans a normal month: `0` for a
 * monthly income; `0` (first paycheck of the month) or `1` (second) for a biweekly income. A third biweekly paycheck is
 * never planned: it is a surplus.
 */
export const occurrenceIndexSchema = type("0 <= number.integer <= 1");

export type OccurrenceIndex = typeof occurrenceIndexSchema.infer;
