import { describe, expect, it } from "vitest";

import {
    householdState,
    ID,
    withHydroAmount,
    withIncome,
    withSamGroceries,
    withVariableExpense
} from "../testing/fixtures.js";
import { roundingImpact } from "./rounding-impact.js";

describe("roundingImpact", () => {
    it("reports nothing when every amount still conforms", () => {
        expect.hasAssertions();
        expect(roundingImpact(householdState(), "dollar")).toStrictEqual({
            changes: [],
            directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
            newErrors: [],
            rounding: "dollar",
            templateWillBeInvalid: false
        });
    });

    it("lists every amount the change rewrites, with names, before and after", () => {
        expect.hasAssertions();

        const impact = roundingImpact(withHydroAmount(householdState(), 8200), "multipleOf5");

        expect(impact.templateWillBeInvalid).toBe(false);
        expect(impact.newErrors).toStrictEqual([]);
        expect(impact.changes).toStrictEqual([
            {
                afterCents: 8500,
                beforeCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: null,
                participantName: "Alex",
                target: { kind: "share", lineId: ID.lineHydro, participantId: ID.alex }
            },
            {
                afterCents: 8500,
                beforeCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: "Alex salary",
                participantName: "Alex",
                target: { incomeId: ID.alexPay, kind: "contribution", lineId: ID.lineHydro, occurrenceIndex: 0 }
            },
            {
                afterCents: 8500,
                beforeCents: 8200,
                direction: "ceil",
                expenseName: "Hydro",
                incomeName: null,
                participantName: null,
                target: { expenseId: ID.hydro, kind: "fixedExpense" }
            }
        ]);
    });

    it("names incomes and variable expenses, and rounds an income down", () => {
        expect.hasAssertions();

        const state = withVariableExpense(
            withIncome(householdState(), ID.samPay, { amountCents: 310_050 }),
            ID.groceries,
            { amountCents: 40_050 }
        );
        const { changes } = roundingImpact(state, "dollar");

        expect(changes).toStrictEqual(
            expect.arrayContaining([
                {
                    afterCents: 310_000,
                    beforeCents: 310_050,
                    direction: "floor",
                    expenseName: null,
                    incomeName: "Sam salary",
                    participantName: "Sam",
                    target: { incomeId: ID.samPay, kind: "income" }
                },
                {
                    afterCents: 40_100,
                    beforeCents: 40_050,
                    direction: "ceil",
                    expenseName: "Groceries",
                    incomeName: null,
                    participantName: null,
                    target: { expenseId: ID.groceries, kind: "variableExpense" }
                }
            ])
        );
    });

    it("reports the errors the rewritten template has that it did not have before", () => {
        expect.hasAssertions();

        // Sam's paycheck (1,000.50) funds exactly Rent (600.00) and Groceries (400.50): once rounded, it is 1,000.00
        // and funds 1,001.00.
        const state = withSamGroceries(withIncome(householdState(), ID.samPay, { amountCents: 100_050 }), 40_050);

        const impact = roundingImpact(state, "dollar");

        expect(impact.newErrors).toStrictEqual([
            {
                allocatedCents: 100_100,
                code: "TEMPLATE_PAYCHECK_OVERALLOCATED",
                incomeId: ID.samPay,
                occurrenceIndex: 0,
                paycheckCents: 100_000
            }
        ]);
        expect(impact.templateWillBeInvalid).toBe(true);
    });

    it("does not report an error the template already had, whatever its amounts", () => {
        expect.hasAssertions();

        // Sam's paycheck (10.50) is already overallocated; rounded down, it stays so with other amounts.
        const state = withIncome(householdState(), ID.samPay, { amountCents: 1050 });
        const impact = roundingImpact(state, "dollar");

        expect(impact.newErrors).toStrictEqual([]);
        expect(impact.templateWillBeInvalid).toBe(true);
    });
});
