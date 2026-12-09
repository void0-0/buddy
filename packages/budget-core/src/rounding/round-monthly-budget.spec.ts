import type { TemplateLine } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";
import { describe, expect, it } from "vitest";

import type { MonthlyBudgetState } from "../state.js";
import { validateTemplate } from "../template/validate-template.js";
import {
    householdState,
    ID,
    lineById,
    withFixedExpense,
    withIncome,
    withLine,
    withSamGroceries
} from "../testing/fixtures.js";
import { applyMonthlyBudgetRounding, roundMonthlyBudget } from "./round-monthly-budget.js";
import type { LineRewrite, MonthlyBudgetRounding } from "./round-monthly-budget.js";

function amountsOf(line: Pick<TemplateLine, "contributions" | "shares">): {
    contributions: number[];
    shares: number[];
} {
    return {
        contributions: line.contributions.map((contribution) => contribution.amountCents),
        shares: line.shares.map((share) => share.amountCents)
    };
}

/** The only line a rewrite changes, or throws. */
function firstLine(rounding: MonthlyBudgetRounding): LineRewrite {
    const [line] = rounding.lines;
    if (!isDefined(line)) {
        throw new Error("No line was rewritten");
    }
    return line;
}

/** Hydro costs `amountCents`, split between Alex (first paycheck) and Sam. */
function withHydroSplit(state: MonthlyBudgetState, amountCents: number, alexCents: number): MonthlyBudgetState {
    const samCents = amountCents - alexCents;
    const hydro = lineById(state, ID.lineHydro);
    return withFixedExpense(
        withLine(state, {
            ...hydro,
            contributions: [
                { amountCents: alexCents, incomeId: ID.alexPay, occurrenceIndex: 0 },
                { amountCents: 0, incomeId: ID.alexPay, occurrenceIndex: 1 },
                { amountCents: samCents, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            shares: [
                { amountCents: alexCents, participantId: ID.alex },
                { amountCents: samCents, participantId: ID.sam }
            ]
        }),
        ID.hydro,
        { amountCents }
    );
}

describe("roundMonthlyBudget", () => {
    it("changes nothing with the exact rounding", () => {
        expect.hasAssertions();

        const state = withHydroSplit(householdState(), 10_001, 3333);

        expect(roundMonthlyBudget(state, "exact")).toStrictEqual({
            fixedExpenses: [],
            incomes: [],
            lines: [],
            variableExpenses: []
        });
    });

    it("changes nothing when every amount already conforms", () => {
        expect.hasAssertions();
        expect(roundMonthlyBudget(householdState(), "multipleOf5")).toStrictEqual({
            fixedExpenses: [],
            incomes: [],
            lines: [],
            variableExpenses: []
        });
    });

    it("spreads the shares and their contributions again in units of the step (33.33 / 66.67 gives 35 / 65)", () => {
        expect.hasAssertions();

        const state = withHydroSplit(householdState(), 10_000, 3333);
        const rounding = roundMonthlyBudget(state, "multipleOf5");

        expect(rounding.fixedExpenses).toStrictEqual([]);
        expect(rounding.lines).toHaveLength(1);
        expect(rounding.lines[0]?.lineId).toBe(ID.lineHydro);
        expect(amountsOf(firstLine(rounding))).toStrictEqual({
            contributions: [3500, 0, 6500],
            shares: [3500, 6500]
        });
        expect(validateTemplate(applyMonthlyBudgetRounding(state, "multipleOf5"), "multipleOf5")).toStrictEqual([]);
    });

    it("rounds incomes down and expenses up, and spreads a balanced line over the rounded expense", () => {
        expect.hasAssertions();

        const state = withIncome(withHydroSplit(householdState(), 8050, 8050), ID.samPay, { amountCents: 310_050 });
        const rounding = roundMonthlyBudget(state, "dollar");

        expect(rounding.incomes).toStrictEqual([{ afterCents: 310_000, beforeCents: 310_050, id: ID.samPay }]);
        expect(rounding.fixedExpenses).toStrictEqual([{ afterCents: 8100, beforeCents: 8050, id: ID.hydro }]);
        expect(amountsOf(firstLine(rounding))).toStrictEqual({
            contributions: [8100, 0, 0],
            shares: [8100, 0]
        });
    });

    it("spreads the shares of a line that was not balanced over their own sum rounded up", () => {
        expect.hasAssertions();

        // Hydro costs 80.00 but its shares add up to 80.50 (Alex 30.25, Sam 50.25).
        const unbalanced = withFixedExpense(withHydroSplit(householdState(), 8050, 3025), ID.hydro, {
            amountCents: 8000
        });
        const rounding = roundMonthlyBudget(unbalanced, "dollar");

        expect(rounding.fixedExpenses).toStrictEqual([]);
        expect(amountsOf(firstLine(rounding))).toStrictEqual({
            contributions: [3000, 0, 5100],
            shares: [3000, 5100]
        });
    });

    it("keeps shares that all weigh nothing at 0", () => {
        expect.hasAssertions();

        const state = withHydroSplit(householdState(), 0, 0);
        const rounding = roundMonthlyBudget(withFixedExpense(state, ID.hydro, { amountCents: 8050 }), "dollar");

        expect(rounding.fixedExpenses).toStrictEqual([{ afterCents: 8100, beforeCents: 8050, id: ID.hydro }]);
        expect(rounding.lines).toStrictEqual([]);
    });

    it("moves from multiples of 5 to even dollars", () => {
        expect.hasAssertions();

        const state = withHydroSplit(householdState(), 8500, 500);
        const rounding = roundMonthlyBudget(state, "evenDollar");

        expect(rounding.fixedExpenses).toStrictEqual([{ afterCents: 8600, beforeCents: 8500, id: ID.hydro }]);
        // 86.00 in 43 units of 2.00, in proportion to 5.00 / 80.00: 2.53 and 40.47 units, the unit left to Alex.
        expect(amountsOf(firstLine(rounding))).toStrictEqual({
            contributions: [600, 0, 8000],
            shares: [600, 8000]
        });
        expect(validateTemplate(applyMonthlyBudgetRounding(state, "evenDollar"), "evenDollar")).toStrictEqual([]);
    });

    it("can leave a paycheck overallocated once its income is rounded down", () => {
        expect.hasAssertions();

        // Sam's paycheck (1,000.50) funds exactly Rent (600.00) and Groceries (400.50).
        const state = withSamGroceries(withIncome(householdState(), ID.samPay, { amountCents: 100_050 }), 40_050);

        const rewritten = applyMonthlyBudgetRounding(state, "dollar");

        expect(rewritten.incomes.find((income) => income.id === ID.samPay)?.amountCents).toBe(100_000);
        expect(validateTemplate(rewritten, "dollar")).toStrictEqual([
            {
                allocatedCents: 100_100,
                code: "TEMPLATE_PAYCHECK_OVERALLOCATED",
                incomeId: ID.samPay,
                occurrenceIndex: 0,
                paycheckCents: 100_000
            }
        ]);
    });
});
