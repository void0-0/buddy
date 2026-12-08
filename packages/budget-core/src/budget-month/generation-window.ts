import { MONTH_FORMAT } from "@buddy/contracts";
import type { Month } from "@buddy/contracts";
import type { TZDate } from "@date-fns/tz";
import { addMonths, compareAsc, differenceInCalendarDays, format, startOfMonth } from "date-fns";

import { firstDayOfMonth, parseMonth } from "../dates/calendar.js";

/**
 * Whether a budget month can be generated for `month` on `today` (a `TZDate` in the configured time zone): any past
 * month, the current month and the next month. Months further ahead are refused: the template may still change.
 */
export function canGenerateMonth(month: Month, today: TZDate): boolean {
    const target = parseMonth(month);
    const next = parseMonth(format(addMonths(startOfMonth(today), 1), MONTH_FORMAT));
    return compareAsc(firstDayOfMonth(target.year, target.month), firstDayOfMonth(next.year, next.month)) <= 0;
}

/**
 * The months the daily job makes sure are generated on `today` (a `TZDate` in the configured time zone): the current
 * month, and the next one once it starts in at most `leadDays` days (with 3, December appears on November 28th, and
 * the month after a 31-day month on its 29th).
 */
export function monthsToGenerate(today: TZDate, leadDays: number): Month[] {
    const nextMonthStart = addMonths(startOfMonth(today), 1);
    const current = format(today, MONTH_FORMAT);
    if (differenceInCalendarDays(nextMonthStart, today) > leadDays) {
        return [current];
    }
    return [current, format(nextMonthStart, MONTH_FORMAT)];
}
