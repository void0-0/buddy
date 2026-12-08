import { type } from "arktype";

/**
 * The days of the week, in the order of date-fns `Day` indexes (`0` is Sunday), so `WEEKDAYS.indexOf(weekday)` is the
 * value date-fns `getDay` returns.
 */
export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

export const weekdaySchema = type.enumerated(...WEEKDAYS);

export type Weekday = typeof weekdaySchema.infer;
