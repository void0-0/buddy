import { describe, expect, it } from "vitest";

import { resolveDay } from "./resolve-day.js";

describe("resolveDay", () => {
    it.each([
        { expected: "2026-03-15", month: 3, rule: { day: 15, kind: "day" as const }, year: 2026 },
        { expected: "2026-01-31", month: 1, rule: { day: 31, kind: "day" as const }, year: 2026 },
        { expected: "2026-04-30", month: 4, rule: { day: 31, kind: "day" as const }, year: 2026 },
        { expected: "2026-02-28", month: 2, rule: { day: 30, kind: "day" as const }, year: 2026 },
        { expected: "2026-02-28", month: 2, rule: { day: 29, kind: "day" as const }, year: 2026 },
        { expected: "2024-02-29", month: 2, rule: { day: 29, kind: "day" as const }, year: 2024 },
        { expected: "2024-02-29", month: 2, rule: { day: 31, kind: "day" as const }, year: 2024 },
        { expected: "2026-01-01", month: 1, rule: { day: 1, kind: "day" as const }, year: 2026 }
    ])("resolves day $rule.day of $year-$month to $expected", ({ expected, month, rule, year }) => {
        expect.hasAssertions();
        expect(resolveDay(rule, year, month)).toBe(expected);
    });

    it.each([
        { expected: "2024-02-29", month: 2, year: 2024 },
        { expected: "2026-02-28", month: 2, year: 2026 },
        { expected: "2026-04-30", month: 4, year: 2026 },
        { expected: "2026-12-31", month: 12, year: 2026 }
    ])("resolves the last day of $year-$month to $expected", ({ expected, month, year }) => {
        expect.hasAssertions();
        expect(resolveDay({ kind: "last" }, year, month)).toBe(expected);
    });

    it.each([0, 13, 1.5])("rejects month %s", (month) => {
        expect.hasAssertions();
        expect(() => resolveDay({ kind: "last" }, 2026, month)).toThrow(RangeError);
    });
});
