import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { amountRoundingSchema } from "./amount-rounding.js";
import { dayOfMonthRuleSchema } from "./day-of-month-rule.js";
import { incomeScheduleSchema } from "./income-schedule.js";

describe("dayOfMonthRuleSchema", () => {
    it.each([{ day: 1, kind: "day" }, { day: 31, kind: "day" }, { kind: "last" }])("accepts %j", (value) => {
        expect.hasAssertions();
        expect(dayOfMonthRuleSchema(value)).toStrictEqual(value);
    });

    it.each([
        { day: 0, kind: "day" },
        { day: 32, kind: "day" },
        { day: 1.5, kind: "day" },
        { kind: "day" },
        { kind: "first" }
    ])("rejects %j", (value) => {
        expect.hasAssertions();
        expect(dayOfMonthRuleSchema(value)).toBeInstanceOf(type.errors);
    });

    it("removes undeclared keys", () => {
        expect.hasAssertions();
        expect(dayOfMonthRuleSchema({ day: 3, extra: true, kind: "day" })).toStrictEqual({ day: 3, kind: "day" });
    });
});

describe("incomeScheduleSchema", () => {
    it.each([
        { day: 31, kind: "day" },
        { kind: "first" },
        { kind: "middle" },
        { kind: "last" },
        { kind: "nthWeekday", n: 1, weekday: "monday" },
        { kind: "nthWeekday", n: 4, weekday: "thursday" },
        { kind: "lastWeekday", weekday: "friday" },
        { anchorDate: "2026-01-09", kind: "biweekly" }
    ])("accepts %j", (value) => {
        expect.hasAssertions();
        expect(incomeScheduleSchema(value)).toStrictEqual(value);
    });

    it.each([
        { day: 0, kind: "day" },
        { kind: "nthWeekday", n: 5, weekday: "thursday" },
        { kind: "nthWeekday", n: 0, weekday: "thursday" },
        { kind: "nthWeekday", n: 2 },
        { kind: "lastWeekday", weekday: "funday" },
        { anchorDate: "2026-02-30", kind: "biweekly" },
        { kind: "biweekly" },
        { kind: "weekly" }
    ])("rejects %j", (value) => {
        expect.hasAssertions();
        expect(incomeScheduleSchema(value)).toBeInstanceOf(type.errors);
    });
});

describe("amountRoundingSchema", () => {
    it.each(["exact", "dollar", "evenDollar", "multipleOf5"])("accepts %s", (value) => {
        expect.hasAssertions();
        expect(amountRoundingSchema(value)).toBe(value);
    });

    it("rejects an unknown rounding", () => {
        expect.hasAssertions();
        expect(amountRoundingSchema("multipleOf10")).toBeInstanceOf(type.errors);
    });
});
