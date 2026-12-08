import { describe, expect, it } from "vitest";

import { householdState, ID, withHydroAmount, withIncome, withVariableExpense } from "../testing/fixtures.js";
import { roundingImpact } from "./rounding-impact.js";

describe("roundingImpact", () => {
    it("reports nothing when every amount still conforms", () => {
        expect.hasAssertions();
        expect(roundingImpact(householdState(), "dollar")).toStrictEqual({
            directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
            items: [],
            rounding: "dollar",
            templateWillBeInvalid: false
        });
    });

    it("lists every amount that will no longer conform, with names and suggestions", () => {
        expect.hasAssertions();

        const impact = roundingImpact(withHydroAmount(householdState(), 8200), "multipleOf5");

        expect(impact.templateWillBeInvalid).toBe(true);
        expect(impact.items).toStrictEqual([
            {
                amountCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: null,
                participantName: "Alex",
                suggestedCents: 8500,
                target: { kind: "share", lineId: ID.lineHydro, participantId: ID.alex }
            },
            {
                amountCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: "Alex salary",
                participantName: "Alex",
                suggestedCents: 8500,
                target: { incomeId: ID.alexPay, kind: "contribution", lineId: ID.lineHydro, occurrenceIndex: 0 }
            },
            {
                amountCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: null,
                participantName: null,
                suggestedCents: 8500,
                target: { expenseId: ID.hydro, kind: "fixedExpense" }
            }
        ]);
    });

    it("names incomes and variable expenses, and suggests rounding an income down", () => {
        expect.hasAssertions();

        const state = withVariableExpense(
            withIncome(householdState(), ID.samPay, { amountCents: 310_050 }),
            ID.groceries,
            {
                amountCents: 40_050
            }
        );
        const { items } = roundingImpact(state, "dollar");

        expect(items).toStrictEqual(
            expect.arrayContaining([
                {
                    amountCents: 310_050,
                    direction: "floor",
                    expenseName: null,
                    incomeName: "Sam salary",
                    participantName: "Sam",
                    suggestedCents: 310_000,
                    target: { incomeId: ID.samPay, kind: "income" }
                },
                {
                    amountCents: 40_050,
                    direction: "ceil",
                    expenseName: "Groceries",
                    incomeName: null,
                    participantName: null,
                    suggestedCents: 40_100,
                    target: { expenseId: ID.groceries, kind: "variableExpense" }
                }
            ])
        );
    });

    it("says the template will be invalid even when it already is for another reason", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.samPay, { amountCents: 1000 });
        const impact = roundingImpact(state, "dollar");

        expect(impact.items).toStrictEqual([]);
        expect(impact.templateWillBeInvalid).toBe(true);
    });
});
