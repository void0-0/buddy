import { DomainErrorCode, MONTH_FORMAT } from "@buddy/contracts";
import type {
    BudgetMonthDetail,
    BudgetMonthLine,
    BudgetMonthStatus,
    EntityId,
    UpdateBudgetMonthLineRequest
} from "@buddy/contracts";
import type { TZDate } from "@date-fns/tz";
import { isDefined } from "@recursyve/nice-ts-utils";
import { format, isBefore } from "date-fns";

import { firstDayOfMonth, parseMonth } from "../dates/calendar.js";

/** What the lifecycle rules read from a budget month: `archivedAt` is `null` while it is not archived. */
export type BudgetMonthLifecycleState = Pick<BudgetMonthDetail, "archivedAt" | "month"> & {
    readonly lines: readonly Pick<BudgetMonthLine, "id" | "paid">[];
};

export type LifecycleCheck<Code extends DomainErrorCode> =
    | { readonly code: Code; readonly ok: false }
    | { readonly ok: true };

/** A line update (`confirmArchive` must be `true` to tick the last unpaid line of a late month). */
export type LinePaidChange = UpdateBudgetMonthLineRequest & { readonly lineId: EntityId };

export type LinePaidChangeCheck =
    | {
          readonly code:
              | typeof DomainErrorCode.BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED
              | typeof DomainErrorCode.BUDGET_MONTH_ARCHIVED;
          readonly ok: false;
      }
    | { readonly archive: boolean; readonly ok: true };

/**
 * The state of a budget month on `today` (a `TZDate` in the configured time zone):
 * - `archived` once archived, or as soon as its month is over with every line paid (the daily job then stores it);
 * - `late` when its month is over with at least one unpaid line;
 * - `open` for the current or a future month, even when every line is paid.
 */
export function budgetMonthStatus(budgetMonth: BudgetMonthLifecycleState, today: TZDate): BudgetMonthStatus {
    if (isDefined(budgetMonth.archivedAt)) {
        return "archived";
    }
    if (!isOver(budgetMonth, today)) {
        return "open";
    }

    return allPaid(budgetMonth.lines) ? "archived" : "late";
}

/** Shorthand for {@link checkRegeneration}: whether the "regenerate" action is available. */
export function canRegenerate(budgetMonth: BudgetMonthLifecycleState, today: TZDate): boolean {
    return checkRegeneration(budgetMonth, today).ok;
}

/**
 * Checks ticking or unticking a line:
 * - an archived budget month is read-only (`BUDGET_MONTH_ARCHIVED`);
 * - ticking the last unpaid line of a late month archives it, in the same transaction, and requires
 *   `confirmArchive: true` (otherwise `BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED`); the result then says `archive`;
 * - anything else is allowed, without archiving (a current month is never archived before its end).
 *
 * Throws when the line is not in the budget month.
 */
export function checkLinePaidChange(
    budgetMonth: BudgetMonthLifecycleState,
    change: LinePaidChange,
    today: TZDate
): LinePaidChangeCheck {
    const line = budgetMonth.lines.find((candidate) => candidate.id === change.lineId);
    if (!isDefined(line)) {
        throw new Error(`Line ${change.lineId} is not in budget month ${budgetMonth.month}`);
    }

    const status = budgetMonthStatus(budgetMonth, today);
    if (status === "archived") {
        return { code: DomainErrorCode.BUDGET_MONTH_ARCHIVED, ok: false };
    }

    const completesLateMonth =
        status === "late" &&
        change.paid &&
        !line.paid &&
        budgetMonth.lines.every((other) => other.id === change.lineId || other.paid);
    if (!completesLateMonth) {
        return { archive: false, ok: true };
    }
    if (change.confirmArchive !== true) {
        return { code: DomainErrorCode.BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED, ok: false };
    }

    return { archive: true, ok: true };
}

/**
 * Whether the budget month can be regenerated from the template: never once archived, and only while no line is
 * paid.
 */
export function checkRegeneration(
    budgetMonth: BudgetMonthLifecycleState,
    today: TZDate
): LifecycleCheck<typeof DomainErrorCode.BUDGET_MONTH_ARCHIVED | typeof DomainErrorCode.BUDGET_MONTH_HAS_PAID_LINES> {
    if (budgetMonthStatus(budgetMonth, today) === "archived") {
        return { code: DomainErrorCode.BUDGET_MONTH_ARCHIVED, ok: false };
    }
    if (budgetMonth.lines.some((line) => line.paid)) {
        return { code: DomainErrorCode.BUDGET_MONTH_HAS_PAID_LINES, ok: false };
    }

    return { ok: true };
}

/**
 * Whether the daily job must archive the budget month: not archived yet, its month is over and every line is paid.
 * The current month is never archived before its end, even when every line is paid.
 */
export function shouldArchive(budgetMonth: BudgetMonthLifecycleState, today: TZDate): boolean {
    return !isDefined(budgetMonth.archivedAt) && isOver(budgetMonth, today) && allPaid(budgetMonth.lines);
}

function allPaid(lines: BudgetMonthLifecycleState["lines"]): boolean {
    return lines.every((line) => line.paid);
}

/**
 * Whether the budget month is over: its month is before the month of `today`. `today` is a `TZDate` in the configured
 * time zone, so the month change happens at midnight there, whatever the time zone of the process.
 */
function isOver(budgetMonth: BudgetMonthLifecycleState, today: TZDate): boolean {
    const { month, year } = parseMonth(budgetMonth.month);
    const current = parseMonth(format(today, MONTH_FORMAT));
    return isBefore(firstDayOfMonth(year, month), firstDayOfMonth(current.year, current.month));
}
