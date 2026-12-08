import { ISO_DATE_FORMAT, MONTH_FORMAT, WEEKDAYS } from "@buddy/contracts";
import type { IsoDate, Month, Weekday } from "@buddy/contracts";
import { TZDate, tz } from "@date-fns/tz";
import { format, getMonth, getYear, parse } from "date-fns";

/**
 * Calendar computations work on dates without time. They run in UTC, which has no daylight saving time, so a result
 * never depends on the time zone of the machine (server or browser) running them.
 */
const CALENDAR_TIME_ZONE = "UTC";

const inCalendar = tz(CALENDAR_TIME_ZONE);

// date-fns only reads the reference date for fields missing from the format.
const REFERENCE_DATE = new TZDate(0, CALENDAR_TIME_ZONE);

/** A calendar month, as numbers: `month` is 1 (January) to 12 (December). */
export interface YearMonth {
    readonly month: number;
    readonly year: number;
}

/** The first day of a month, at midnight in the calendar time zone. */
export function firstDayOfMonth(year: number, month: number): TZDate {
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        throw new RangeError(`Invalid month: year ${year}, month ${month}`);
    }

    return new TZDate(year, month - 1, 1, CALENDAR_TIME_ZONE);
}

/** Formats a calendar date as an {@link IsoDate}. */
export function formatIsoDate(date: Date): IsoDate {
    return format(date, ISO_DATE_FORMAT);
}

/** Parses an {@link IsoDate} into a date at midnight in the calendar time zone. */
export function parseIsoDate(value: IsoDate): Date {
    return parse(value, ISO_DATE_FORMAT, REFERENCE_DATE, { in: inCalendar });
}

/** Splits a {@link Month} (`YYYY-MM`) into its year and month numbers. */
export function parseMonth(value: Month): YearMonth {
    const date = parse(value, MONTH_FORMAT, REFERENCE_DATE, { in: inCalendar });
    return { month: getMonth(date) + 1, year: getYear(date) };
}

/** The date-fns `Day` index (`0` is Sunday) of a weekday. */
export function weekdayIndex(weekday: Weekday): number {
    return WEEKDAYS.indexOf(weekday);
}
