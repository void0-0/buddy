import type { BudgetMonthDetail, BudgetMonthLine, BudgetMonthPaycheck } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import {
    accountSummaries,
    budgetMonthProgress,
    isFullyPaid,
    needsArchiveConfirmation,
    paycheckViews,
    withLinePaid
} from "./budget-month-view";

function line(id: string, amountCents: number, accountName: string, paid = false, sortOrder = 0): BudgetMonthLine {
    return { accountName, amountCents, dueDate: null, expenseName: `Expense ${id}`, id, paid, paidAt: null, sortOrder };
}

function paycheck(
    id: string,
    date: string,
    amountCents: number,
    lines: BudgetMonthLine[],
    isSurplus = false
): BudgetMonthPaycheck {
    return { amountCents, date, id, incomeName: "Salary", isSurplus, lines, participantName: "Alex", sortOrder: 0 };
}

function month(paychecks: BudgetMonthPaycheck[], status: BudgetMonthDetail["status"] = "open"): BudgetMonthDetail {
    return {
        archivedAt: null,
        canRegenerate: true,
        generatedAt: "2026-03-01T05:00:00.000Z",
        householdId: "h",
        id: "m",
        month: "2026-03",
        paychecks,
        status
    };
}

describe("the budget month view", () => {
    it("groups the transfers by paycheck in date order, with the allocated and remaining amounts", () => {
        expect.hasAssertions();

        const views = paycheckViews(
            month([
                paycheck("p2", "2026-03-15", 200_000, [line("c", 30_000, "Joint")]),
                paycheck("p1", "2026-03-01", 200_000, [
                    line("b", 8000, "Joint", false, 1),
                    line("a", 30_000, "Joint", false, 0)
                ]),
                paycheck("p3", "2026-03-29", 200_000, [], true)
            ])
        );

        expect(views.map((view) => view.paycheck.id)).toStrictEqual(["p1", "p2", "p3"]);
        expect(views[0]?.paycheck.lines.map((transfer) => transfer.id)).toStrictEqual(["a", "b"]);
        expect(views.map((view) => [view.allocatedCents, view.remainingCents])).toStrictEqual([
            [38_000, 162_000],
            [30_000, 170_000],
            [0, 200_000]
        ]);
    });

    it("measures the progress by transfers and by amount", () => {
        expect.hasAssertions();

        const progress = budgetMonthProgress(
            month([
                paycheck("p1", "2026-03-01", 200_000, [line("a", 30_000, "Joint", true), line("b", 10_000, "Joint")])
            ])
        );

        expect(progress).toStrictEqual({
            lineCount: 2,
            paidCents: 30_000,
            paidLineCount: 1,
            percent: 50,
            totalCents: 40_000
        });
    });

    it("sums what goes to each account", () => {
        expect.hasAssertions();
        expect(
            accountSummaries(
                month([
                    paycheck("p1", "2026-03-01", 200_000, [
                        line("a", 30_000, "Joint", true),
                        line("b", 5000, "Savings")
                    ]),
                    paycheck("p2", "2026-03-15", 200_000, [line("c", 20_000, "Joint")])
                ])
            )
        ).toStrictEqual([
            { accountName: "Joint", lineCount: 2, paidCents: 30_000, totalCents: 50_000 },
            { accountName: "Savings", lineCount: 1, paidCents: 0, totalCents: 5000 }
        ]);
    });

    it("is fully paid once every transfer is ticked, never without transfers", () => {
        expect.hasAssertions();
        expect(isFullyPaid(month([paycheck("p1", "2026-03-01", 1, [line("a", 1, "J", true)])]))).toBe(true);
        expect(
            isFullyPaid(month([paycheck("p1", "2026-03-01", 1, [line("a", 1, "J", true), line("b", 1, "J")])]))
        ).toBe(false);
        expect(isFullyPaid(month([paycheck("p1", "2026-03-01", 1, [], true)]))).toBe(false);
    });

    it("asks to confirm the freeze only when ticking the last unpaid line of a late month", () => {
        expect.hasAssertions();

        const late = month([paycheck("p1", "2026-03-01", 1, [line("a", 1, "J", true), line("b", 1, "J")])], "late");

        expect(needsArchiveConfirmation(late, "b", true)).toBe(true);
        expect(needsArchiveConfirmation(late, "a", false)).toBe(false);
        expect(needsArchiveConfirmation({ ...late, status: "open" }, "b", true)).toBe(false);
        expect(
            needsArchiveConfirmation(
                month([paycheck("p1", "2026-03-01", 1, [line("a", 1, "J"), line("b", 1, "J")])], "late"),
                "b",
                true
            )
        ).toBe(false);
    });

    it("ticks one line of a month, leaving the others", () => {
        expect.hasAssertions();

        const ticked = withLinePaid(
            month([paycheck("p1", "2026-03-01", 1, [line("a", 1, "J"), line("b", 1, "J")])]),
            "b",
            true
        );

        expect(ticked.paychecks[0]?.lines.map((transfer) => transfer.paid)).toStrictEqual([false, true]);
    });
});
