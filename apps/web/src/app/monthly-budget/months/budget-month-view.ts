import type { BudgetMonthDetail, BudgetMonthLine, BudgetMonthPaycheck } from "@buddy/contracts";

const FULL_PERCENT = 100;

/** "How much goes to account X": the transfers of the month to one account. */
export interface AccountSummary {
    readonly accountName: string;
    readonly lineCount: number;
    readonly paidCents: number;
    readonly totalCents: number;
}

/** How far the month is: transfers done and money moved. */
export interface BudgetMonthProgress {
    readonly lineCount: number;
    readonly paidCents: number;
    readonly paidLineCount: number;
    /** 0 to 100, by number of transfers. */
    readonly percent: number;
    readonly totalCents: number;
}

/** A paycheck of the Months page: its transfers and how much of it they take. */
export interface PaycheckView {
    /** What the transfers take from the paycheck. */
    readonly allocatedCents: number;
    readonly paycheck: BudgetMonthPaycheck;
    /** What is left of the paycheck after the transfers (negative when they take more than it brings). */
    readonly remainingCents: number;
}

/** The transfers of the month per destination account, by account name. */
export function accountSummaries(detail: Pick<BudgetMonthDetail, "paychecks">): AccountSummary[] {
    const byAccount = new Map<string, AccountSummary>();
    for (const line of allLines(detail)) {
        const current = byAccount.get(line.accountName) ?? {
            accountName: line.accountName,
            lineCount: 0,
            paidCents: 0,
            totalCents: 0
        };
        byAccount.set(line.accountName, {
            ...current,
            lineCount: current.lineCount + 1,
            paidCents: current.paidCents + (line.paid ? line.amountCents : 0),
            totalCents: current.totalCents + line.amountCents
        });
    }
    return [...byAccount.values()].toSorted((a, b) => a.accountName.localeCompare(b.accountName));
}

/** The progress of the month, by transfers ticked and by amount. */
export function budgetMonthProgress(detail: Pick<BudgetMonthDetail, "paychecks">): BudgetMonthProgress {
    const lines = allLines(detail);
    const paid = lines.filter((line) => line.paid);
    return {
        lineCount: lines.length,
        paidCents: sum(paid),
        paidLineCount: paid.length,
        percent: lines.length === 0 ? 0 : Math.round((paid.length / lines.length) * FULL_PERCENT),
        totalCents: sum(lines)
    };
}

/** Whether every transfer of the month is ticked (a month without transfers is not "done"). */
export function isFullyPaid(detail: Pick<BudgetMonthDetail, "paychecks">): boolean {
    const lines = allLines(detail);
    return lines.length > 0 && lines.every((line) => line.paid);
}

/**
 * Whether ticking a line freezes the month, which must be confirmed first: the month is late and the line is its
 * last unpaid one (the API refuses it with `BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED` otherwise).
 */
export function needsArchiveConfirmation(
    detail: Pick<BudgetMonthDetail, "paychecks" | "status">,
    lineId: string,
    paid: boolean
): boolean {
    if (!paid || detail.status !== "late") {
        return false;
    }
    const unpaid = allLines(detail).filter((line) => !line.paid);
    return unpaid.length === 1 && unpaid[0]?.id === lineId;
}

/** The paychecks in date order (then their order in the month), each with its allocated and remaining amounts. */
export function paycheckViews(detail: Pick<BudgetMonthDetail, "paychecks">): PaycheckView[] {
    return detail.paychecks
        .toSorted((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder)
        .map((paycheck) => {
            const allocatedCents = sum(paycheck.lines);
            return {
                allocatedCents,
                paycheck: { ...paycheck, lines: paycheck.lines.toSorted((a, b) => a.sortOrder - b.sortOrder) },
                remainingCents: paycheck.amountCents - allocatedCents
            };
        });
}

/** The month with one line ticked or unticked (an optimistic update). */
export function withLinePaid(detail: BudgetMonthDetail, lineId: string, paid: boolean): BudgetMonthDetail {
    return {
        ...detail,
        paychecks: detail.paychecks.map((paycheck) => ({
            ...paycheck,
            lines: paycheck.lines.map((line) => (line.id === lineId ? { ...line, paid } : line))
        }))
    };
}

function allLines(detail: Pick<BudgetMonthDetail, "paychecks">): BudgetMonthLine[] {
    return detail.paychecks.flatMap((paycheck) => paycheck.lines);
}

function sum(lines: readonly BudgetMonthLine[]): number {
    return lines.reduce((total, line) => total + line.amountCents, 0);
}
