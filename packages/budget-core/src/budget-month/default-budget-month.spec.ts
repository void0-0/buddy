import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { defaultBudgetMonth } from "./default-budget-month.js";
import type { BudgetMonthChoice } from "./default-budget-month.js";

const TIME_ZONE = "America/Toronto";

function at(year: number, month: number, day: number, hour = 12): TZDate {
    return new TZDate(year, month - 1, day, hour, 0, TIME_ZONE);
}

function paid(month: string): BudgetMonthChoice {
    return { lineCount: 3, month, paidLineCount: 3 };
}

function unpaid(month: string): BudgetMonthChoice {
    return { lineCount: 3, month, paidLineCount: 2 };
}

describe("defaultBudgetMonth", () => {
    it("shows the current month while the next one is not generated", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([unpaid("2026-11")], at(2026, 11, 27))).toBe("2026-11");
        expect(defaultBudgetMonth([paid("2026-11")], at(2026, 11, 27))).toBe("2026-11");
    });

    it("keeps the current month while it has unpaid lines, even when the next one is generated", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([unpaid("2026-11"), unpaid("2026-12")], at(2026, 11, 28))).toBe("2026-11");
    });

    it("moves to the generated next month once the current one is fully paid", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-11"), unpaid("2026-12")], at(2026, 11, 28))).toBe("2026-12");
    });

    it("counts a current month without lines as fully paid", () => {
        expect.hasAssertions();
        expect(
            defaultBudgetMonth(
                [{ lineCount: 0, month: "2026-11", paidLineCount: 0 }, unpaid("2026-12")],
                at(2026, 11, 28)
            )
        ).toBe("2026-12");
    });

    it("shows the new current month on the 1st once the previous one is fully paid", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-11"), unpaid("2026-12")], at(2026, 12, 1, 0))).toBe("2026-12");
    });

    it("shows the next month when the current one does not exist", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-10"), unpaid("2026-12")], at(2026, 11, 29))).toBe("2026-12");
    });

    it("falls back to the most recent past month when every past month is fully paid", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-08"), paid("2026-10"), paid("2025-12")], at(2026, 11, 15))).toBe(
            "2026-10"
        );
    });

    it("shows an unpaid past month before the current one", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([unpaid("2026-11"), unpaid("2026-12")], at(2026, 12, 5))).toBe("2026-11");
    });

    it("shows the oldest unpaid past month first", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([unpaid("2026-11"), unpaid("2026-10"), unpaid("2026-12")], at(2026, 12, 5))).toBe(
            "2026-10"
        );
        expect(defaultBudgetMonth([unpaid("2026-08"), paid("2026-10")], at(2026, 11, 15))).toBe("2026-08");
    });

    it("shows the current month once the past months are fully paid", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-11"), unpaid("2026-12")], at(2026, 12, 5))).toBe("2026-12");
    });

    it("shows an unpaid past month even when the current one is paid and the next one generated", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([unpaid("2026-10"), paid("2026-11"), unpaid("2026-12")], at(2026, 11, 28))).toBe(
            "2026-10"
        );
    });

    it("never defaults to a month two months ahead", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-11"), unpaid("2027-01")], at(2026, 11, 30))).toBe("2026-11");
        expect(defaultBudgetMonth([paid("2026-10"), unpaid("2027-01")], at(2026, 11, 30))).toBe("2026-10");
        expect(defaultBudgetMonth([unpaid("2027-01")], at(2026, 11, 30))).toBeUndefined();
    });

    it("returns undefined when no budget month exists", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([], at(2026, 11, 15))).toBeUndefined();
    });

    it("crosses the year boundary", () => {
        expect.hasAssertions();
        expect(defaultBudgetMonth([paid("2026-12"), unpaid("2027-01")], at(2026, 12, 29))).toBe("2027-01");
    });

    it("reads the month in the configured time zone", () => {
        expect.hasAssertions();

        // 2026-12-01T02:00Z is still November 30 in Toronto.
        const lateNovember = new TZDate(Date.UTC(2026, 11, 1, 2, 0), TIME_ZONE);

        expect(defaultBudgetMonth([unpaid("2026-11"), unpaid("2026-12")], lateNovember)).toBe("2026-11");
    });
});
