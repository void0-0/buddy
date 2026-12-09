import { describe, expect, it } from "vitest";

import { dueDayRule, dueDayValue } from "../shared/due-day-select.component";
import { sortExpenses } from "./expenses";

describe("the expenses", () => {
    it("sort by due day, the last day after the others, no due date last, then by name", () => {
        expect.hasAssertions();
        expect(
            sortExpenses([
                { dueDay: null, name: "Groceries" },
                { dueDay: { kind: "last" }, name: "Phone" },
                { dueDay: { day: 15, kind: "day" }, name: "Insurance" },
                { dueDay: { day: 1, kind: "day" }, name: "Rent" },
                { dueDay: null, name: "Gas" }
            ]).map((expense) => expense.name)
        ).toStrictEqual(["Rent", "Insurance", "Phone", "Gas", "Groceries"]);
    });

    it("map a due day to its select value and back", () => {
        expect.hasAssertions();
        expect([null, { kind: "last" as const }, { day: 31, kind: "day" as const }].map(dueDayValue)).toStrictEqual([
            "none",
            "last",
            "31"
        ]);
        expect(["none", "last", "3"].map(dueDayRule)).toStrictEqual([null, { kind: "last" }, { day: 3, kind: "day" }]);
    });
});
