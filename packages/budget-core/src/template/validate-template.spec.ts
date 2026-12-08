import { describe, expect, it } from "vitest";

import {
    householdState,
    ID,
    lineById,
    withHydroAmount,
    withIncome,
    withLine,
    withVariableExpense
} from "../testing/fixtures.js";
import { validateTemplate } from "./validate-template.js";

describe("validateTemplate", () => {
    it("accepts a balanced template", () => {
        expect.hasAssertions();
        expect(validateTemplate(householdState(), "exact")).toStrictEqual([]);
        expect(validateTemplate(householdState(), "dollar")).toStrictEqual([]);
    });

    it("requires the shares of a line to add up to the expense amount", () => {
        expect.hasAssertions();

        const state = householdState();
        const rent = lineById(state, ID.lineRent);
        const errors = validateTemplate(
            withLine(state, {
                ...rent,
                contributions: [
                    { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                    { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                    { amountCents: 50_000, incomeId: ID.samPay, occurrenceIndex: 0 }
                ],
                shares: [
                    { amountCents: 60_000, participantId: ID.alex },
                    { amountCents: 50_000, participantId: ID.sam }
                ]
            }),
            "exact"
        );

        expect(errors).toStrictEqual([
            { actualCents: 110_000, code: "TEMPLATE_LINE_SHARES_MISMATCH", expectedCents: 120_000, lineId: ID.lineRent }
        ]);
    });

    it("requires each participant's contributions to add up to their share", () => {
        expect.hasAssertions();

        const state = householdState();
        const rent = lineById(state, ID.lineRent);
        const errors = validateTemplate(
            withLine(state, {
                ...rent,
                contributions: [
                    { amountCents: 30_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                    { amountCents: 20_000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                    { amountCents: 60_000, incomeId: ID.samPay, occurrenceIndex: 0 }
                ]
            }),
            "exact"
        );

        expect(errors).toStrictEqual([
            {
                actualCents: 50_000,
                code: "TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH",
                expectedCents: 60_000,
                lineId: ID.lineRent,
                participantId: ID.alex
            }
        ]);
    });

    it("refuses contributions above a paycheck amount", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.samPay, { amountCents: 90_000 });

        // Sam's paycheck funds 40,000 of groceries and 60,000 of rent: 100,000 from a 90,000 paycheck.
        expect(validateTemplate(state, "exact")).toStrictEqual([
            {
                allocatedCents: 100_000,
                code: "TEMPLATE_PAYCHECK_OVERALLOCATED",
                incomeId: ID.samPay,
                occurrenceIndex: 0,
                paycheckCents: 90_000
            }
        ]);
    });

    it("accepts a paycheck allocated exactly to its amount", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.samPay, { amountCents: 100_000 });

        expect(validateTemplate(state, "exact")).toStrictEqual([]);
    });

    it("refuses negative contributions", () => {
        expect.hasAssertions();

        const state = householdState();
        const hydro = lineById(state, ID.lineHydro);
        const errors = validateTemplate(
            withLine(state, {
                ...hydro,
                contributions: [
                    { amountCents: 10_000, incomeId: ID.alexPay, occurrenceIndex: 0 },
                    { amountCents: -2000, incomeId: ID.alexPay, occurrenceIndex: 1 },
                    { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
                ]
            }),
            "exact"
        );

        expect(errors).toStrictEqual([
            {
                amountCents: -2000,
                code: "TEMPLATE_CONTRIBUTION_NEGATIVE",
                incomeId: ID.alexPay,
                lineId: ID.lineHydro,
                occurrenceIndex: 1
            }
        ]);
    });

    it("also reports a negative contribution that does not conform to the rounding", () => {
        expect.hasAssertions();

        const state = householdState();
        const hydro = lineById(state, ID.lineHydro);
        const errors = validateTemplate(
            withLine(state, {
                ...hydro,
                contributions: [
                    { amountCents: 10_050, incomeId: ID.alexPay, occurrenceIndex: 0 },
                    { amountCents: -2050, incomeId: ID.alexPay, occurrenceIndex: 1 },
                    { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
                ]
            }),
            "dollar"
        );

        expect(errors).toContainEqual({
            amountCents: -2050,
            code: "TEMPLATE_CONTRIBUTION_NEGATIVE",
            incomeId: ID.alexPay,
            lineId: ID.lineHydro,
            occurrenceIndex: 1
        });
        expect(errors).toContainEqual({
            amountCents: -2050,
            code: "AMOUNT_NOT_ROUNDED",
            direction: "ceil",
            rounding: "dollar",
            suggestedCents: -2000,
            target: { incomeId: ID.alexPay, kind: "contribution", lineId: ID.lineHydro, occurrenceIndex: 1 }
        });
    });

    it("reports an income of an unknown participant and an expense of an unknown account", () => {
        expect.hasAssertions();

        const state = withVariableExpense(
            withIncome(householdState(), ID.samPay, { participantId: ID.ghost }),
            ID.groceries,
            {
                accountId: ID.ghostAccount
            }
        );

        expect(validateTemplate(state, "exact")).toStrictEqual(
            expect.arrayContaining([
                { code: "TEMPLATE_UNKNOWN_INCOME_PARTICIPANT", incomeId: ID.samPay, participantId: ID.ghost },
                {
                    accountId: ID.ghostAccount,
                    code: "TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT",
                    expenseId: ID.groceries,
                    expenseKind: "variable"
                }
            ])
        );
    });

    it("reports references to things that do not exist and duplicates", () => {
        expect.hasAssertions();

        const state = householdState();
        const hydro = lineById(state, ID.lineHydro);
        const broken = withLine(state, {
            ...hydro,
            contributions: [
                ...hydro.contributions,
                { amountCents: 0, incomeId: ID.ghostPay, occurrenceIndex: 0 },
                { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 1 },
                { amountCents: 0, incomeId: ID.samPay, occurrenceIndex: 0 }
            ],
            shares: [
                ...hydro.shares,
                { amountCents: 0, participantId: ID.ghost },
                { amountCents: 0, participantId: ID.sam }
            ]
        });
        const errors = validateTemplate(
            {
                ...broken,
                template: {
                    lines: [
                        ...broken.template.lines,
                        { ...lineById(state, ID.lineRent), id: ID.lineRent2 },
                        { contributions: [], expenseId: ID.ghost, expenseKind: "fixed", id: ID.lineGhost, shares: [] }
                    ]
                }
            },
            "exact"
        );

        expect(errors).toStrictEqual(
            expect.arrayContaining([
                { code: "TEMPLATE_UNKNOWN_PARTICIPANT", lineId: ID.lineHydro, participantId: ID.ghost },
                { code: "TEMPLATE_DUPLICATE_SHARE", lineId: ID.lineHydro, participantId: ID.sam },
                { code: "TEMPLATE_UNKNOWN_INCOME", incomeId: ID.ghostPay, lineId: ID.lineHydro },
                { code: "TEMPLATE_UNKNOWN_OCCURRENCE", incomeId: ID.samPay, lineId: ID.lineHydro, occurrenceIndex: 1 },
                {
                    code: "TEMPLATE_DUPLICATE_CONTRIBUTION",
                    incomeId: ID.samPay,
                    lineId: ID.lineHydro,
                    occurrenceIndex: 0
                },
                { code: "TEMPLATE_DUPLICATE_LINE", expenseId: ID.rent, expenseKind: "fixed", lineId: ID.lineRent2 },
                { code: "TEMPLATE_UNKNOWN_EXPENSE", expenseId: ID.ghost, expenseKind: "fixed", lineId: ID.lineGhost }
            ])
        );
    });

    it("reports an expense without a line", () => {
        expect.hasAssertions();

        const state = householdState();
        const errors = validateTemplate(
            { ...state, template: { lines: state.template.lines.filter((line) => line.id !== ID.lineGroceries) } },
            "exact"
        );

        expect(errors).toStrictEqual([
            { code: "TEMPLATE_MISSING_LINE", expenseId: ID.groceries, expenseKind: "variable" }
        ]);
    });

    it("reports every amount that does not conform to the rounding, with a correction in its direction", () => {
        expect.hasAssertions();

        // Hydro costs 82.00: with multipleOf5 (500 cents), the expense, Alex's share and contribution do not conform.
        const errors = validateTemplate(withHydroAmount(householdState(), 8200), "multipleOf5");

        expect(errors).toStrictEqual([
            {
                amountCents: 8200,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "ceil",
                rounding: "multipleOf5",
                suggestedCents: 8500,
                target: { kind: "share", lineId: ID.lineHydro, participantId: ID.alex }
            },
            {
                amountCents: 8200,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "ceil",
                rounding: "multipleOf5",
                suggestedCents: 8500,
                target: { incomeId: ID.alexPay, kind: "contribution", lineId: ID.lineHydro, occurrenceIndex: 0 }
            },
            {
                amountCents: 8200,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "ceil",
                rounding: "multipleOf5",
                suggestedCents: 8500,
                target: { expenseId: ID.hydro, kind: "fixedExpense" }
            }
        ]);
        expect(validateTemplate(withHydroAmount(householdState(), 8100), "evenDollar")).toHaveLength(3);
        expect(validateTemplate(withHydroAmount(householdState(), 8200), "dollar")).toStrictEqual([]);
    });

    it("reports a non-conforming variable expense", () => {
        expect.hasAssertions();

        const state = withVariableExpense(householdState(), ID.groceries, { amountCents: 40_001 });

        expect(validateTemplate(state, "dollar")).toStrictEqual(
            expect.arrayContaining([
                {
                    amountCents: 40_001,
                    code: "AMOUNT_NOT_ROUNDED",
                    direction: "ceil",
                    rounding: "dollar",
                    suggestedCents: 40_100,
                    target: { expenseId: ID.groceries, kind: "variableExpense" }
                }
            ])
        );
    });

    it("rounds a non-conforming income down", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.samPay, { amountCents: 310_050 });

        expect(validateTemplate(state, "dollar")).toStrictEqual([
            {
                amountCents: 310_050,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "floor",
                rounding: "dollar",
                suggestedCents: 310_000,
                target: { incomeId: ID.samPay, kind: "income" }
            }
        ]);
    });

    it("accepts an empty household", () => {
        expect.hasAssertions();
        expect(
            validateTemplate(
                {
                    accounts: [],
                    fixedExpenses: [],
                    incomes: [],
                    participants: [],
                    template: { lines: [] },
                    variableExpenses: []
                },
                "multipleOf5"
            )
        ).toStrictEqual([]);
    });
});
