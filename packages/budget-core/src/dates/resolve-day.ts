import type { DayOfMonthRule, IsoDate } from "@buddy/contracts";
import { getDaysInMonth, lastDayOfMonth, setDate } from "date-fns";

import { firstDayOfMonth, formatIsoDate } from "./calendar.js";

/**
 * The date a {@link DayOfMonthRule} falls on in a month (`month` is 1 to 12). An exact day missing from the month
 * (the 31st in April, the 30th in February) falls back to the month's last day.
 */
export function resolveDay(rule: DayOfMonthRule, year: number, month: number): IsoDate {
    const start = firstDayOfMonth(year, month);

    if (rule.kind === "last") {
        return formatIsoDate(lastDayOfMonth(start));
    }

    return formatIsoDate(setDate(start, Math.min(rule.day, getDaysInMonth(start))));
}
