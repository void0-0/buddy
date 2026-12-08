import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { canGenerateMonth, monthsToGenerate } from "./generation-window.js";

const TIME_ZONE = "America/Toronto";

function at(year: number, month: number, day: number, hour = 12): TZDate {
    return new TZDate(year, month - 1, day, hour, 0, TIME_ZONE);
}

describe("monthsToGenerate", () => {
    it.each([
        { day: at(2026, 11, 27), expected: ["2026-11"] },
        { day: at(2026, 11, 28), expected: ["2026-11", "2026-12"] },
        { day: at(2026, 11, 30), expected: ["2026-11", "2026-12"] },
        { day: at(2027, 1, 28), expected: ["2027-01"] },
        { day: at(2027, 1, 29), expected: ["2027-01", "2027-02"] },
        { day: at(2026, 12, 29, 23), expected: ["2026-12", "2027-01"] },
        { day: at(2026, 12, 1, 0), expected: ["2026-12"] }
    ])("on $day: $expected", ({ day, expected }) => {
        expect.hasAssertions();
        expect(monthsToGenerate(day, 3)).toStrictEqual(expected);
    });

    it("with no lead days, adds the next month only on the last day", () => {
        expect.hasAssertions();
        expect(monthsToGenerate(at(2026, 11, 29), 0)).toStrictEqual(["2026-11"]);
        expect(monthsToGenerate(at(2026, 11, 30), 0)).toStrictEqual(["2026-11"]);
        expect(monthsToGenerate(at(2026, 11, 30), 1)).toStrictEqual(["2026-11", "2026-12"]);
    });

    it("follows the month change of the configured time zone, not UTC", () => {
        expect.hasAssertions();
        // 21:00 on November 30th in Toronto is already December 1st in UTC.
        expect(monthsToGenerate(at(2026, 11, 30, 21), 3)).toStrictEqual(["2026-11", "2026-12"]);
    });
});

describe("canGenerateMonth", () => {
    it.each([
        { expected: true, month: "2020-01" },
        { expected: true, month: "2026-11" },
        { expected: true, month: "2026-12" },
        { expected: false, month: "2027-01" },
        { expected: false, month: "2030-06" }
    ])("on November 15th 2026, $month: $expected", ({ expected, month }) => {
        expect.hasAssertions();
        expect(canGenerateMonth(month, at(2026, 11, 15))).toBe(expected);
    });

    it("accepts January of the next year in December", () => {
        expect.hasAssertions();
        expect(canGenerateMonth("2027-01", at(2026, 12, 31, 23))).toBe(true);
        expect(canGenerateMonth("2027-02", at(2026, 12, 31, 23))).toBe(false);
    });
});
