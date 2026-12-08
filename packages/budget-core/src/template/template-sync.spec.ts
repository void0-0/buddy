import { describe, expect, it } from "vitest";

import type { MonthlyBudgetState } from "../state.js";
import { householdState, ID, lineById, testId, withFixedExpense, withIncome } from "../testing/fixtures.js";
import { addExpenseLine, createTemplateLine, reconcileTemplate, removeExpenseLine } from "./template-sync.js";
import { validateTemplate } from "./validate-template.js";

function idGenerator(): () => string {
    let next = 0;
    return () => {
        next += 1;
        return testId(next);
    };
}

describe("createTemplateLine", () => {
    it("creates a share of 0 per participant and a contribution of 0 per planned paycheck", () => {
        expect.hasAssertions();
        expect(createTemplateLine(ID.lineX, { expenseId: ID.x, expenseKind: "fixed" }, householdState())).toStrictEqual(
            {
                contributions: [
                    { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 0 },
                    { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 1 },
                    { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
                ],
                expenseId: ID.x,
                expenseKind: "fixed",
                id: ID.lineX,
                shares: [
                    { amountCents: 0, participantId: ID.alex },
                    { amountCents: 0, participantId: ID.sam }
                ]
            }
        );
    });
});

describe("addExpenseLine and removeExpenseLine", () => {
    it("adds the line of a created expense, unbalanced until its amounts are entered", () => {
        expect.hasAssertions();

        const state = householdState();
        const withPhone: MonthlyBudgetState = {
            ...state,
            variableExpenses: [
                ...state.variableExpenses,
                { accountId: ID.joint, amountCents: 5000, dueDay: null, id: ID.phone, name: "Phone" }
            ]
        };
        const lines = addExpenseLine(
            state.template.lines,
            ID.linePhone,
            { expenseId: ID.phone, expenseKind: "variable" },
            withPhone
        );

        expect(lines).toHaveLength(5);
        expect(validateTemplate({ ...withPhone, template: { lines } }, "exact")).toStrictEqual([
            { actualCents: 0, code: "TEMPLATE_LINE_SHARES_MISMATCH", expectedCents: 5000, lineId: ID.linePhone }
        ]);
    });

    it("removes the line of a deleted expense", () => {
        expect.hasAssertions();

        const lines = removeExpenseLine(householdState().template.lines, { expenseId: ID.rent, expenseKind: "fixed" });

        expect(lines.map((line) => line.id)).toStrictEqual([ID.lineGroceries, ID.lineInternet, ID.lineHydro]);
    });

    it("only removes the line of the matching expense kind", () => {
        expect.hasAssertions();
        expect(
            removeExpenseLine(householdState().template.lines, { expenseId: ID.rent, expenseKind: "variable" })
        ).toHaveLength(4);
    });
});

describe("reconcileTemplate", () => {
    it("leaves an up-to-date template unchanged", () => {
        expect.hasAssertions();

        const state = householdState();

        expect(reconcileTemplate(state.template.lines, state, idGenerator())).toStrictEqual(state.template.lines);
    });

    it("gives a new participant a share of 0 in every line", () => {
        expect.hasAssertions();

        const state = householdState();
        const context = { ...state, participants: [...state.participants, { id: ID.kim, name: "Kim", sortOrder: 2 }] };
        const lines = reconcileTemplate(state.template.lines, context, idGenerator());

        for (const line of lines) {
            expect(line.shares.at(-1)).toStrictEqual({ amountCents: 0, participantId: ID.kim });
        }

        expect(validateTemplate({ ...context, template: { lines } }, "exact")).toStrictEqual([]);
    });

    it("gives a new income a contribution of 0 per planned paycheck in every line", () => {
        expect.hasAssertions();

        const state = householdState();
        const context: MonthlyBudgetState = {
            ...state,
            incomes: [
                ...state.incomes,
                {
                    amountCents: 50_000,
                    id: ID.samBonus,
                    name: "Sam side job",
                    participantId: ID.sam,
                    schedule: { anchorDate: "2026-01-09", kind: "biweekly" }
                }
            ]
        };
        const lines = reconcileTemplate(state.template.lines, context, idGenerator());

        for (const line of lines) {
            expect(line.contributions.slice(-2)).toStrictEqual([
                { amountCents: 0, incomeId: ID.samBonus, occurrenceIndex: 0 },
                { amountCents: 0, incomeId: ID.samBonus, occurrenceIndex: 1 }
            ]);
        }
    });

    it("drops what refers to removed participants, incomes and occurrences", () => {
        expect.hasAssertions();

        const state = householdState();
        const context: MonthlyBudgetState = {
            // Alex's income becomes monthly: its second occurrence is no longer planned.
            ...withIncome(state, ID.alexPay, { schedule: { kind: "middle" } }),
            participants: state.participants.filter((participant) => participant.id !== ID.sam)
        };
        const rent = lineById(
            { ...state, template: { lines: reconcileTemplate(state.template.lines, context, idGenerator()) } },
            ID.lineRent
        );

        expect(rent.shares).toStrictEqual([{ amountCents: 60_000, participantId: ID.alex }]);
        expect(rent.contributions).toStrictEqual([
            { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
            { amountCents: 60_000, incomeId: ID.samPay, occurrenceIndex: 0 }
        ]);
    });

    it("removes the lines of deleted expenses, duplicate lines, and adds the missing ones", () => {
        expect.hasAssertions();

        const state = householdState();
        const context: MonthlyBudgetState = {
            ...state,
            fixedExpenses: [
                ...state.fixedExpenses.filter((expense) => expense.id !== ID.hydro),
                {
                    accountId: ID.joint,
                    amountCents: 3000,
                    dueDay: { day: 10, kind: "day" },
                    id: ID.insurance,
                    name: "Insurance"
                }
            ]
        };
        const duplicateRent = { ...lineById(state, ID.lineRent), id: ID.lineRent2 };
        const lines = reconcileTemplate([...state.template.lines, duplicateRent], context, idGenerator());

        expect(lines.map((line) => [line.id, line.expenseId])).toStrictEqual([
            [ID.lineGroceries, ID.groceries],
            [ID.lineRent, ID.rent],
            [ID.lineInternet, ID.internet],
            [testId(1), ID.insurance]
        ]);
    });

    it("never changes amounts: a changed expense amount leaves its line unbalanced", () => {
        expect.hasAssertions();

        const state = householdState();
        const context = withFixedExpense(state, ID.rent, { amountCents: 125_000 });
        const lines = reconcileTemplate(state.template.lines, context, idGenerator());

        expect(lines).toStrictEqual(state.template.lines);
        expect(validateTemplate({ ...context, template: { lines } }, "exact")).toStrictEqual([
            { actualCents: 120_000, code: "TEMPLATE_LINE_SHARES_MISMATCH", expectedCents: 125_000, lineId: ID.lineRent }
        ]);
    });
});
