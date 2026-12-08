import { MONTH_FORMAT } from "@buddy/contracts";
import type { BudgetMonthSummary, Month } from "@buddy/contracts";
import type { TZDate } from "@date-fns/tz";
import { isDefined } from "@recursyve/nice-ts-utils";
import { addMonths, compareAsc, format, startOfMonth } from "date-fns";

import { firstDayOfMonth, parseMonth } from "../dates/calendar.js";

/** What the Months page knows about each generated budget month. */
export type BudgetMonthChoice = Pick<BudgetMonthSummary, "lineCount" | "month" | "paidLineCount">;

/**
 * The budget month the Months page shows by default on `today` (a `TZDate` in the configured time zone), among the
 * generated ones, in this order of priority:
 * 1. the oldest past budget month that is not fully paid: unfinished work comes first;
 * 2. the current month's budget month, unless it is fully paid (every line paid; no line counts as fully paid) and
 *    the next month's budget month is already generated (a few days before its month starts): then the next one;
 * 3. without a budget month for the current month: the next month's, otherwise the most recent past one;
 * 4. `undefined` when no budget month exists up to the next month.
 */
export function defaultBudgetMonth(budgetMonths: readonly BudgetMonthChoice[], today: TZDate): Month | undefined {
    const currentMonth = format(today, MONTH_FORMAT);
    const nextMonth = format(addMonths(startOfMonth(today), 1), MONTH_FORMAT);
    const past = budgetMonths
        .filter((budgetMonth) => compareMonths(budgetMonth.month, currentMonth) < 0)
        .toSorted((a, b) => compareMonths(a.month, b.month));

    const oldestUnfinished = past.find((budgetMonth) => !isFullyPaid(budgetMonth));
    if (isDefined(oldestUnfinished)) {
        return oldestUnfinished.month;
    }

    const current = budgetMonths.find((budgetMonth) => budgetMonth.month === currentMonth);
    const next = budgetMonths.find((budgetMonth) => budgetMonth.month === nextMonth);
    if (isDefined(current)) {
        return isDefined(next) && isFullyPaid(current) ? next.month : current.month;
    }

    return next?.month ?? past.at(-1)?.month;
}

function compareMonths(a: Month, b: Month): number {
    const left = parseMonth(a);
    const right = parseMonth(b);
    return compareAsc(firstDayOfMonth(left.year, left.month), firstDayOfMonth(right.year, right.month));
}

function isFullyPaid(budgetMonth: BudgetMonthChoice): boolean {
    return budgetMonth.paidLineCount >= budgetMonth.lineCount;
}
