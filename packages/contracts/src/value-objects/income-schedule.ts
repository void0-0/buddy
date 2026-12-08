import { type } from "arktype";

import { isoDateSchema } from "../primitives/iso-date.js";
import { weekdaySchema } from "../primitives/weekday.js";

/** Paid on an exact day of each month, falling back to the last day when the month is shorter. */
export const dayIncomeScheduleSchema = type({
    "+": "delete",
    day: "1 <= number.integer <= 31",
    kind: "'day'"
});

/** Paid on the 1st of each month. */
export const firstIncomeScheduleSchema = type({ "+": "delete", kind: "'first'" });

/** Paid in the middle of each month, the 15th. */
export const middleIncomeScheduleSchema = type({ "+": "delete", kind: "'middle'" });

/** Paid on the last day of each month. */
export const lastIncomeScheduleSchema = type({ "+": "delete", kind: "'last'" });

/** Paid on the nth (1 to 4) given weekday of each month, such as the 2nd Thursday. */
export const nthWeekdayIncomeScheduleSchema = type({
    "+": "delete",
    kind: "'nthWeekday'",
    n: "1 <= number.integer <= 4",
    weekday: weekdaySchema
});

/** Paid on the last given weekday of each month, such as the last Friday. */
export const lastWeekdayIncomeScheduleSchema = type({
    "+": "delete",
    kind: "'lastWeekday'",
    weekday: weekdaySchema
});

/**
 * Paid every two weeks, on the anchor date and every 14 days before and after it. The anchor can be any past or future
 * paycheck date. A month gets two paychecks, sometimes three.
 */
export const biweeklyIncomeScheduleSchema = type({
    "+": "delete",
    anchorDate: isoDateSchema,
    kind: "'biweekly'"
});

/** When an income is paid. */
export const incomeScheduleSchema = dayIncomeScheduleSchema
    .or(firstIncomeScheduleSchema)
    .or(middleIncomeScheduleSchema)
    .or(lastIncomeScheduleSchema)
    .or(nthWeekdayIncomeScheduleSchema)
    .or(lastWeekdayIncomeScheduleSchema)
    .or(biweeklyIncomeScheduleSchema);

export type IncomeSchedule = typeof incomeScheduleSchema.infer;
