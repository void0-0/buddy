import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ID, testId } from "../testing/fixtures.js";
import {
    budgetMonthStatus,
    canRegenerate,
    checkLinePaidChange,
    checkRegeneration,
    shouldArchive
} from "./budget-month-status.js";
import type { BudgetMonthLifecycleState } from "./budget-month-status.js";

const TIME_ZONE = "America/Toronto";

/** A moment in the configured time zone. */
function at(year: number, month: number, day: number, hour = 12, minute = 0): TZDate {
    return new TZDate(year, month - 1, day, hour, minute, TIME_ZONE);
}

function budgetMonth(
    paid: readonly boolean[],
    overrides: Partial<BudgetMonthLifecycleState> = {}
): BudgetMonthLifecycleState {
    return {
        archivedAt: null,
        lines: paid.map((isPaid, index) => ({ id: testId(index), paid: isPaid })),
        month: "2026-03",
        ...overrides
    };
}

describe("budgetMonthStatus and shouldArchive", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("keeps the current month open, even when every line is paid", () => {
        expect.hasAssertions();

        const fullyPaid = budgetMonth([true, true]);

        expect(budgetMonthStatus(fullyPaid, at(2026, 3, 31, 23, 59))).toBe("open");
        expect(shouldArchive(fullyPaid, at(2026, 3, 31, 23, 59))).toBe(false);
        expect(budgetMonthStatus(budgetMonth([true, false]), at(2026, 3, 15))).toBe("open");
    });

    it("keeps a future month open", () => {
        expect.hasAssertions();
        expect(budgetMonthStatus(budgetMonth([false]), at(2026, 2, 27))).toBe("open");
        expect(shouldArchive(budgetMonth([true]), at(2026, 2, 27))).toBe(false);
    });

    it("makes a past month with an unpaid line late, at the month change", () => {
        expect.hasAssertions();

        const unpaid = budgetMonth([true, false]);

        expect(budgetMonthStatus(unpaid, at(2026, 4, 1, 0, 0))).toBe("late");
        expect(shouldArchive(unpaid, at(2026, 4, 1, 0, 0))).toBe(false);
    });

    it("archives a past month whose lines are all paid, at the month change", () => {
        expect.hasAssertions();

        const fullyPaid = budgetMonth([true, true]);

        expect(budgetMonthStatus(fullyPaid, at(2026, 4, 1, 0, 0))).toBe("archived");
        expect(shouldArchive(fullyPaid, at(2026, 4, 1, 0, 0))).toBe(true);
        expect(shouldArchive(fullyPaid, at(2027, 1, 10))).toBe(true);
    });

    it("archives a past month without lines", () => {
        expect.hasAssertions();
        expect(shouldArchive(budgetMonth([]), at(2026, 4, 2))).toBe(true);
    });

    it("keeps an archived month archived and never archives it twice", () => {
        expect.hasAssertions();

        const archived = budgetMonth([true], { archivedAt: "2026-04-01T04:00:00Z" });

        expect(budgetMonthStatus(archived, at(2026, 4, 2))).toBe("archived");
        expect(shouldArchive(archived, at(2026, 4, 2))).toBe(false);
    });

    it("changes month at midnight in the configured time zone, not in UTC", () => {
        expect.hasAssertions();

        const unpaid = budgetMonth([false]);

        // 2026-03-31 23:30 in Toronto is already 2026-04-01 03:30 in UTC.
        expect(budgetMonthStatus(unpaid, at(2026, 3, 31, 23, 30))).toBe("open");
        expect(budgetMonthStatus(unpaid, at(2026, 4, 1, 0, 30))).toBe("late");
    });

    it("gives the same result for the same instant whatever the time zone of the process", () => {
        expect.hasAssertions();

        // 2026-04-01T02:00Z is still March 31 in Toronto, already April 1 in UTC.
        const instant = Date.UTC(2026, 3, 1, 2, 0);
        const unpaid = budgetMonth([false]);
        const results = ["UTC", "Pacific/Kiritimati", "Pacific/Honolulu"].map((processTimeZone) => {
            vi.stubEnv("TZ", processTimeZone);
            return {
                processMonth: format(new Date(instant), "yyyy-MM"),
                status: budgetMonthStatus(unpaid, new TZDate(instant, TIME_ZONE))
            };
        });

        // The process time zone did change what a plain Date reads...
        expect(results.map((result) => result.processMonth)).toStrictEqual(["2026-04", "2026-04", "2026-03"]);
        // ...but not the status, read in the configured time zone.
        expect(results.map((result) => result.status)).toStrictEqual(["open", "open", "open"]);
    });

    it("compares months across years", () => {
        expect.hasAssertions();
        expect(budgetMonthStatus(budgetMonth([false], { month: "2025-12" }), at(2026, 1, 1, 9))).toBe("late");
        expect(budgetMonthStatus(budgetMonth([false], { month: "2027-01" }), at(2026, 12, 31, 9))).toBe("open");
    });
});

describe("checkRegeneration", () => {
    it("allows regenerating while no line is paid", () => {
        expect.hasAssertions();
        expect(checkRegeneration(budgetMonth([false, false]), at(2026, 3, 10))).toStrictEqual({ ok: true });
        expect(canRegenerate(budgetMonth([false, false]), at(2026, 3, 10))).toBe(true);
        expect(canRegenerate(budgetMonth([false]), at(2026, 5, 10))).toBe(true);
    });

    it("refuses regenerating once a line is paid", () => {
        expect.hasAssertions();
        expect(checkRegeneration(budgetMonth([true, false]), at(2026, 3, 10))).toStrictEqual({
            code: "BUDGET_MONTH_HAS_PAID_LINES",
            ok: false
        });
        expect(canRegenerate(budgetMonth([true, false]), at(2026, 3, 10))).toBe(false);
    });

    it("refuses regenerating an archived month", () => {
        expect.hasAssertions();
        expect(
            checkRegeneration(budgetMonth([], { archivedAt: "2026-04-01T04:00:00Z" }), at(2026, 4, 10))
        ).toStrictEqual({
            code: "BUDGET_MONTH_ARCHIVED",
            ok: false
        });
    });
});

describe("checkLinePaidChange", () => {
    const afterTheMonth = at(2026, 4, 3);

    it("allows ticking and unticking in an open month, without archiving", () => {
        expect.hasAssertions();
        expect(
            checkLinePaidChange(budgetMonth([true, false]), { lineId: testId(1), paid: true }, at(2026, 3, 20))
        ).toStrictEqual({
            archive: false,
            ok: true
        });
        expect(
            checkLinePaidChange(budgetMonth([true, true]), { lineId: testId(0), paid: false }, at(2026, 3, 20))
        ).toStrictEqual({
            archive: false,
            ok: true
        });
    });

    it("requires a confirmation to tick the last line of a late month", () => {
        expect.hasAssertions();
        expect(
            checkLinePaidChange(budgetMonth([true, false]), { lineId: testId(1), paid: true }, afterTheMonth)
        ).toStrictEqual({
            code: "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED",
            ok: false
        });
        expect(
            checkLinePaidChange(
                budgetMonth([true, false]),
                { confirmArchive: false, lineId: testId(1), paid: true },
                afterTheMonth
            )
        ).toStrictEqual({ code: "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED", ok: false });
    });

    it("archives a late month when its last line is ticked with confirmation", () => {
        expect.hasAssertions();
        expect(
            checkLinePaidChange(
                budgetMonth([true, false]),
                { confirmArchive: true, lineId: testId(1), paid: true },
                afterTheMonth
            )
        ).toStrictEqual({ archive: true, ok: true });
    });

    it("lets a late month be filled in late without archiving while lines remain", () => {
        expect.hasAssertions();
        expect(
            checkLinePaidChange(budgetMonth([false, false]), { lineId: testId(0), paid: true }, afterTheMonth)
        ).toStrictEqual({
            archive: false,
            ok: true
        });
        expect(
            checkLinePaidChange(budgetMonth([true, false]), { lineId: testId(0), paid: false }, afterTheMonth)
        ).toStrictEqual({
            archive: false,
            ok: true
        });
    });

    it("refuses any change in an archived month", () => {
        expect.hasAssertions();
        expect(
            checkLinePaidChange(
                budgetMonth([true], { archivedAt: "2026-04-01T04:00:00Z" }),
                { lineId: testId(0), paid: false },
                afterTheMonth
            )
        ).toStrictEqual({ code: "BUDGET_MONTH_ARCHIVED", ok: false });
        expect(
            checkLinePaidChange(budgetMonth([true, true]), { lineId: testId(0), paid: false }, afterTheMonth)
        ).toStrictEqual({
            code: "BUDGET_MONTH_ARCHIVED",
            ok: false
        });
    });

    it("throws for a line of another budget month", () => {
        expect.hasAssertions();
        expect(() =>
            checkLinePaidChange(budgetMonth([false]), { lineId: ID.other, paid: true }, afterTheMonth)
        ).toThrow(`Line ${ID.other} is not in budget month 2026-03`);
    });
});
