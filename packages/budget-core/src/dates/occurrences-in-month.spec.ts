import { describe, expect, it } from "vitest";

import { occurrencesInMonth, plannedPaycheckCount } from "./occurrences-in-month.js";

describe("occurrencesInMonth", () => {
    describe("monthly schedules", () => {
        it.each([
            { expected: ["2026-04-01"], schedule: { kind: "first" as const } },
            { expected: ["2026-04-15"], schedule: { kind: "middle" as const } },
            { expected: ["2026-04-30"], schedule: { kind: "last" as const } },
            { expected: ["2026-04-10"], schedule: { day: 10, kind: "day" as const } },
            { expected: ["2026-04-30"], schedule: { day: 31, kind: "day" as const } }
        ])("pays $schedule.kind in April 2026 on $expected", ({ expected, schedule }) => {
            expect.hasAssertions();
            expect(occurrencesInMonth(schedule, 2026, 4)).toStrictEqual(expected);
        });

        it("falls back to the last day of a leap and a common February", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth({ day: 30, kind: "day" }, 2024, 2)).toStrictEqual(["2024-02-29"]);
            expect(occurrencesInMonth({ day: 30, kind: "day" }, 2026, 2)).toStrictEqual(["2026-02-28"]);
            expect(occurrencesInMonth({ kind: "last" }, 2024, 2)).toStrictEqual(["2024-02-29"]);
        });
    });

    describe("weekday schedules", () => {
        // March 2026 starts on a Sunday: its Thursdays are the 5th, 12th, 19th and 26th.
        it.each([
            { expected: "2026-03-05", n: 1 },
            { expected: "2026-03-12", n: 2 },
            { expected: "2026-03-19", n: 3 },
            { expected: "2026-03-26", n: 4 }
        ])("pays the Thursday number $n of March 2026 on $expected", ({ expected, n }) => {
            expect.hasAssertions();
            expect(occurrencesInMonth({ kind: "nthWeekday", n, weekday: "thursday" }, 2026, 3)).toStrictEqual([
                expected
            ]);
        });

        it("pays the last Thursday on the 5th Thursday when the month has one", () => {
            expect.hasAssertions();

            // January 2026 has five Thursdays: the 1st, 8th, 15th, 22nd and 29th.
            expect(occurrencesInMonth({ kind: "lastWeekday", weekday: "thursday" }, 2026, 1)).toStrictEqual([
                "2026-01-29"
            ]);
            expect(occurrencesInMonth({ kind: "nthWeekday", n: 4, weekday: "thursday" }, 2026, 1)).toStrictEqual([
                "2026-01-22"
            ]);
        });

        it("pays the last Thursday on the 4th Thursday when the 5th is missing", () => {
            expect.hasAssertions();

            // February 2026 has four Thursdays: the 5th, 12th, 19th and 26th.
            expect(occurrencesInMonth({ kind: "lastWeekday", weekday: "thursday" }, 2026, 2)).toStrictEqual([
                "2026-02-26"
            ]);
        });

        it("gives no date for a missing 5th weekday", () => {
            expect.hasAssertions();

            // The schema limits n to 4; a 5th Thursday would be missing from February 2026.
            expect(occurrencesInMonth({ kind: "nthWeekday", n: 5, weekday: "thursday" }, 2026, 2)).toStrictEqual([]);
        });

        it("handles a weekday on the 1st and on the last day of the month", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth({ kind: "nthWeekday", n: 1, weekday: "sunday" }, 2026, 2)).toStrictEqual([
                "2026-02-01"
            ]);
            expect(occurrencesInMonth({ kind: "lastWeekday", weekday: "saturday" }, 2026, 2)).toStrictEqual([
                "2026-02-28"
            ]);
        });
    });

    describe("biweekly schedule", () => {
        const pastAnchor = { anchorDate: "2026-01-02", kind: "biweekly" as const };
        const futureAnchor = { anchorDate: "2026-12-18", kind: "biweekly" as const };

        it("gives three paychecks in a month with three paydays", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth(pastAnchor, 2026, 1)).toStrictEqual(["2026-01-02", "2026-01-16", "2026-01-30"]);
        });

        it("gives two paychecks in a normal month", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth(pastAnchor, 2026, 2)).toStrictEqual(["2026-02-13", "2026-02-27"]);
        });

        it("counts forward from an anchor in the past", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth(pastAnchor, 2026, 12)).toStrictEqual(["2026-12-04", "2026-12-18"]);
            expect(occurrencesInMonth(pastAnchor, 2027, 1)).toStrictEqual(["2027-01-01", "2027-01-15", "2027-01-29"]);
        });

        it("counts backward from an anchor in the future", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth(futureAnchor, 2026, 1)).toStrictEqual(["2026-01-02", "2026-01-16", "2026-01-30"]);
            expect(occurrencesInMonth(futureAnchor, 2025, 12)).toStrictEqual(["2025-12-05", "2025-12-19"]);
        });

        it("includes the anchor itself and a payday on the last day of the month", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth({ anchorDate: "2026-03-31", kind: "biweekly" }, 2026, 3)).toStrictEqual([
                "2026-03-03",
                "2026-03-17",
                "2026-03-31"
            ]);
        });

        it("gives three paychecks in a leap February starting on a payday", () => {
            expect.hasAssertions();
            expect(occurrencesInMonth({ anchorDate: "2024-02-01", kind: "biweekly" }, 2024, 2)).toStrictEqual([
                "2024-02-01",
                "2024-02-15",
                "2024-02-29"
            ]);
            expect(occurrencesInMonth({ anchorDate: "2026-02-01", kind: "biweekly" }, 2026, 2)).toStrictEqual([
                "2026-02-01",
                "2026-02-15"
            ]);
        });

        it("gives the same dates whatever anchor of the same series is used", () => {
            expect.hasAssertions();

            const series = ["2019-12-27", "2026-01-02", "2026-06-19", "2031-05-16"];

            for (const anchorDate of series) {
                expect(occurrencesInMonth({ anchorDate, kind: "biweekly" }, 2026, 5)).toStrictEqual([
                    "2026-05-08",
                    "2026-05-22"
                ]);
            }
        });
    });
});

describe("plannedPaycheckCount", () => {
    it("plans two paychecks for a biweekly income and one otherwise", () => {
        expect.hasAssertions();
        expect(plannedPaycheckCount({ anchorDate: "2026-01-02", kind: "biweekly" })).toBe(2);
        expect(plannedPaycheckCount({ kind: "middle" })).toBe(1);
        expect(plannedPaycheckCount({ kind: "lastWeekday", weekday: "friday" })).toBe(1);
    });
});
