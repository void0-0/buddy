import { type } from "arktype";

/** An exact day of the month. A day missing from a month (the 31st in April) falls back to the month's last day. */
export const exactDayOfMonthRuleSchema = type({
    "+": "delete",
    day: "1 <= number.integer <= 31",
    kind: "'day'"
});

/** The last day of the month. */
export const lastDayOfMonthRuleSchema = type({
    "+": "delete",
    kind: "'last'"
});

/** When in a month an expense is due. */
export const dayOfMonthRuleSchema = exactDayOfMonthRuleSchema.or(lastDayOfMonthRuleSchema);

export type DayOfMonthRule = typeof dayOfMonthRuleSchema.infer;
