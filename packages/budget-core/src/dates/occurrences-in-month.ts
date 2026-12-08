import type { IncomeSchedule, IsoDate, Weekday } from "@buddy/contracts";
import {
    addWeeks,
    differenceInCalendarDays,
    eachDayOfInterval,
    getDay,
    isBefore,
    isSameMonth,
    lastDayOfMonth
} from "date-fns";

import { firstDayOfMonth, formatIsoDate, parseIsoDate, weekdayIndex } from "./calendar.js";
import { resolveDay } from "./resolve-day.js";

/** Day of the month a `middle` schedule pays on. */
export const MIDDLE_OF_MONTH_DAY = 15;

/** Number of weeks between two paychecks of a biweekly income. */
const BIWEEKLY_PERIOD_WEEKS = 2;

/** Number of days between two paychecks of a biweekly income. */
const BIWEEKLY_PERIOD_DAYS = 14;

/**
 * The paycheck dates of an income in a month (`month` is 1 to 12), in ascending order: one date for a monthly
 * schedule, two or three for a biweekly one. An exact day missing from the month falls back to its last day.
 */
export function occurrencesInMonth(schedule: IncomeSchedule, year: number, month: number): IsoDate[] {
    switch (schedule.kind) {
        case "biweekly": {
            return biweeklyOccurrences(schedule.anchorDate, year, month);
        }
        case "day": {
            return [resolveDay({ day: schedule.day, kind: "day" }, year, month)];
        }
        case "first": {
            return [resolveDay({ day: 1, kind: "day" }, year, month)];
        }
        case "last": {
            return [resolveDay({ kind: "last" }, year, month)];
        }
        case "lastWeekday": {
            return weekdaysInMonth(year, month, schedule.weekday).slice(-1).map(formatIsoDate);
        }
        case "middle": {
            return [resolveDay({ day: MIDDLE_OF_MONTH_DAY, kind: "day" }, year, month)];
        }
        case "nthWeekday": {
            // Every weekday occurs at least four times a month, so `n` (1 to 4) always exists.
            return weekdaysInMonth(year, month, schedule.weekday)
                .slice(schedule.n - 1, schedule.n)
                .map(formatIsoDate);
        }
    }
}

/**
 * How many paychecks of an income the template plans: a normal month has one monthly paycheck, or two biweekly
 * paychecks. A third biweekly paycheck in a month is a surplus, never planned.
 */
export function plannedPaycheckCount(schedule: IncomeSchedule): number {
    return schedule.kind === "biweekly" ? 2 : 1;
}

function biweeklyOccurrences(anchorDate: IsoDate, year: number, month: number): IsoDate[] {
    const start = firstDayOfMonth(year, month);
    const anchor = parseIsoDate(anchorDate);

    // The anchor is a paycheck date in the past or in the future (then the period count is negative). Step whole
    // periods from it to the last paycheck before the 1st of the month, then to the first one on or after it.
    const periodsFromAnchor = Math.floor(differenceInCalendarDays(start, anchor) / BIWEEKLY_PERIOD_DAYS);
    let paycheck = addWeeks(anchor, periodsFromAnchor * BIWEEKLY_PERIOD_WEEKS);
    while (isBefore(paycheck, start)) {
        paycheck = addWeeks(paycheck, BIWEEKLY_PERIOD_WEEKS);
    }

    const dates: IsoDate[] = [];
    while (isSameMonth(paycheck, start)) {
        dates.push(formatIsoDate(paycheck));
        paycheck = addWeeks(paycheck, BIWEEKLY_PERIOD_WEEKS);
    }

    return dates;
}

function weekdaysInMonth(year: number, month: number, weekday: Weekday): Date[] {
    const start = firstDayOfMonth(year, month);
    const index = weekdayIndex(weekday);
    return eachDayOfInterval({ end: lastDayOfMonth(start), start }).filter((day) => getDay(day) === index);
}
