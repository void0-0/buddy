import { describe, expect, it } from "vitest";

import { householdState, ID } from "../testing/fixtures.js";
import { sortTemplateLines } from "./template-order.js";

describe("sortTemplateLines", () => {
    it("orders fixed expenses by day, then dated variable expenses by day, then undated ones by name", () => {
        expect.hasAssertions();

        const state = householdState();

        expect(sortTemplateLines(state.template.lines, state).map((line) => line.id)).toStrictEqual([
            ID.lineRent,
            ID.lineHydro,
            ID.lineInternet,
            ID.lineGroceries
        ]);
    });

    it("sorts a last due day after the 31st, and ties by name then id", () => {
        expect.hasAssertions();

        const state = {
            fixedExpenses: [
                {
                    accountId: ID.accountA,
                    amountCents: 1,
                    dueDay: { kind: "last" as const },
                    id: ID.fixedLast,
                    name: "Alpha"
                },
                {
                    accountId: ID.accountA,
                    amountCents: 1,
                    dueDay: { day: 31, kind: "day" as const },
                    id: ID.fixed31,
                    name: "Zulu"
                },
                {
                    accountId: ID.accountA,
                    amountCents: 1,
                    dueDay: { day: 5, kind: "day" as const },
                    id: ID.fixed5b,
                    name: "Bravo"
                },
                {
                    accountId: ID.accountA,
                    amountCents: 1,
                    dueDay: { day: 5, kind: "day" as const },
                    id: ID.fixed5a,
                    name: "bravo"
                }
            ],
            variableExpenses: [
                { accountId: ID.accountA, amountCents: 1, dueDay: null, id: ID.variableEau, name: "eau" },
                { accountId: ID.accountA, amountCents: 1, dueDay: null, id: ID.variableElec, name: "Électricité" },
                {
                    accountId: ID.accountA,
                    amountCents: 1,
                    dueDay: { day: 2, kind: "day" as const },
                    id: ID.variable2,
                    name: "Gym"
                }
            ]
        };
        const lines = [
            { expenseId: ID.variableElec, expenseKind: "variable" as const },
            { expenseId: ID.missing, expenseKind: "fixed" as const },
            { expenseId: ID.variableEau, expenseKind: "variable" as const },
            { expenseId: ID.fixedLast, expenseKind: "fixed" as const },
            { expenseId: ID.variable2, expenseKind: "variable" as const },
            { expenseId: ID.fixed31, expenseKind: "fixed" as const },
            { expenseId: ID.fixed5b, expenseKind: "fixed" as const },
            { expenseId: ID.fixed5a, expenseKind: "fixed" as const }
        ];

        expect(sortTemplateLines(lines, state).map((line) => line.expenseId)).toStrictEqual([
            ID.fixed5a,
            ID.fixed5b,
            ID.fixed31,
            ID.fixedLast,
            ID.variable2,
            ID.variableEau,
            ID.variableElec,
            ID.missing
        ]);
    });

    it("does not mutate its input", () => {
        expect.hasAssertions();

        const state = householdState();
        const before = state.template.lines.map((line) => line.id);
        sortTemplateLines(state.template.lines, state);

        expect(state.template.lines.map((line) => line.id)).toStrictEqual(before);
    });
});
