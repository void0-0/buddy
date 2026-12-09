import { TZDate } from "@date-fns/tz";
import { describe, expect, it } from "vitest";

import { DAYS_OF_MONTH, ordinalDay, weekdayName } from "./day-labels";
import { scheduleOfKind } from "./income-schedules";

const TODAY = TZDate.tz("America/Toronto", 2026, 2, 10);

describe("the income schedules", () => {
    it.each([
        ["first", { kind: "first" }],
        ["middle", { kind: "middle" }],
        ["last", { kind: "last" }],
        ["day", { day: 1, kind: "day" }],
        ["nthWeekday", { kind: "nthWeekday", n: 1, weekday: "friday" }],
        ["lastWeekday", { kind: "lastWeekday", weekday: "friday" }],
        ["biweekly", { anchorDate: "2026-03-10", kind: "biweekly" }]
    ] as const)("switch to %s with sensible defaults", (kind, expected) => {
        expect.hasAssertions();
        expect(scheduleOfKind(kind, { kind: "first" }, TODAY)).toStrictEqual(expected);
    });

    it("keep what both kinds share", () => {
        expect.hasAssertions();
        expect(scheduleOfKind("lastWeekday", { kind: "nthWeekday", n: 3, weekday: "monday" }, TODAY)).toStrictEqual({
            kind: "lastWeekday",
            weekday: "monday"
        });
        expect(scheduleOfKind("biweekly", { anchorDate: "2025-12-05", kind: "biweekly" }, TODAY)).toStrictEqual({
            anchorDate: "2025-12-05",
            kind: "biweekly"
        });
    });

    it("name the days in each language", () => {
        expect.hasAssertions();
        expect(DAYS_OF_MONTH).toHaveLength(31);
        expect([1, 2, 22].map((day) => ordinalDay(day, "en"))).toStrictEqual(["1st", "2nd", "22nd"]);
        expect([1, 2, 22].map((day) => ordinalDay(day, "fr"))).toStrictEqual(["1er", "2", "22"]);
        expect([weekdayName("friday", "en"), weekdayName("friday", "fr")]).toStrictEqual(["Friday", "vendredi"]);
    });
});
