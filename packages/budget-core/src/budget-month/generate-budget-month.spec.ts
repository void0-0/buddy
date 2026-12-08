import { describe, expect, it } from "vitest";

import type { MonthlyBudgetState } from "../state.js";
import { validateTemplate } from "../template/validate-template.js";
import { householdState, ID, lineById, withIncome, withLine } from "../testing/fixtures.js";
import { generateBudgetMonth } from "./generate-budget-month.js";
import type { GeneratedBudgetMonth } from "./generate-budget-month.js";

function generated(state: MonthlyBudgetState, month: string): GeneratedBudgetMonth {
    const result = generateBudgetMonth(state, month, "exact");
    if (!result.ok) {
        throw new Error(`Generation failed: ${JSON.stringify(result.errors)}`);
    }
    return result.budgetMonth;
}

describe("generateBudgetMonth", () => {
    it("generates one paycheck per real paycheck, with a surplus third biweekly paycheck", () => {
        expect.hasAssertions();
        expect(generated(householdState(), "2026-01")).toStrictEqual({
            month: "2026-01",
            paychecks: [
                {
                    amountCents: 310_000,
                    date: "2026-01-01",
                    incomeName: "Sam salary",
                    isSurplus: false,
                    lines: [
                        {
                            accountName: "Joint account",
                            amountCents: 60_000,
                            dueDate: "2026-01-01",
                            expenseName: "Rent",
                            sortOrder: 0
                        },
                        {
                            accountName: "Joint account",
                            amountCents: 40_000,
                            dueDate: null,
                            expenseName: "Groceries",
                            sortOrder: 1
                        }
                    ],
                    participantName: "Sam",
                    sortOrder: 0
                },
                {
                    amountCents: 200_000,
                    date: "2026-01-02",
                    incomeName: "Alex salary",
                    isSurplus: false,
                    lines: [
                        {
                            accountName: "Joint account",
                            amountCents: 30_000,
                            dueDate: "2026-01-01",
                            expenseName: "Rent",
                            sortOrder: 0
                        },
                        {
                            accountName: "Joint account",
                            amountCents: 8000,
                            dueDate: "2026-01-31",
                            expenseName: "Hydro",
                            sortOrder: 1
                        }
                    ],
                    participantName: "Alex",
                    sortOrder: 1
                },
                {
                    amountCents: 200_000,
                    date: "2026-01-16",
                    incomeName: "Alex salary",
                    isSurplus: false,
                    lines: [
                        {
                            accountName: "Joint account",
                            amountCents: 30_000,
                            dueDate: "2026-01-01",
                            expenseName: "Rent",
                            sortOrder: 0
                        },
                        {
                            accountName: "Savings",
                            amountCents: 6000,
                            dueDate: "2026-01-20",
                            expenseName: "Internet",
                            sortOrder: 1
                        }
                    ],
                    participantName: "Alex",
                    sortOrder: 2
                },
                {
                    amountCents: 200_000,
                    date: "2026-01-30",
                    incomeName: "Alex salary",
                    isSurplus: true,
                    lines: [],
                    participantName: "Alex",
                    sortOrder: 3
                }
            ]
        });
    });

    it("generates a two-paycheck month without surplus, with due dates in the month", () => {
        expect.hasAssertions();

        const { paychecks } = generated(householdState(), "2026-02");

        expect(
            paychecks.map((paycheck) => [paycheck.date, paycheck.participantName, paycheck.isSurplus])
        ).toStrictEqual([
            ["2026-02-01", "Sam", false],
            ["2026-02-13", "Alex", false],
            ["2026-02-27", "Alex", false]
        ]);
        expect(paychecks[1]?.lines.find((line) => line.expenseName === "Hydro")?.dueDate).toBe("2026-02-28");
    });

    it("handles three biweekly paychecks in a leap February", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.alexPay, {
            schedule: { anchorDate: "2024-02-01", kind: "biweekly" }
        });
        const { paychecks } = generated(state, "2024-02");

        expect(
            paychecks
                .filter((paycheck) => paycheck.participantName === "Alex")
                .map((paycheck) => [paycheck.date, paycheck.isSurplus])
        ).toStrictEqual([
            ["2024-02-01", false],
            ["2024-02-15", false],
            ["2024-02-29", true]
        ]);
        expect(paychecks.find((paycheck) => paycheck.date === "2024-02-29")?.lines).toStrictEqual([]);
    });

    it("orders paychecks of the same date by participant, then income order", () => {
        expect.hasAssertions();

        const state: MonthlyBudgetState = {
            ...withIncome(householdState(), ID.alexPay, { schedule: { anchorDate: "2026-03-01", kind: "biweekly" } }),
            participants: [
                { id: ID.alex, name: "Alex", sortOrder: 5 },
                { id: ID.sam, name: "Sam", sortOrder: 1 }
            ]
        };

        expect(
            generated(state, "2026-03")
                .paychecks.slice(0, 2)
                .map((paycheck) => paycheck.participantName)
        ).toStrictEqual(["Sam", "Alex"]);
    });

    it("skips zero contributions and keeps template order under each paycheck", () => {
        expect.hasAssertions();

        const { paychecks } = generated(householdState(), "2026-01");

        expect(paychecks.flatMap((paycheck) => paycheck.lines).every((line) => line.amountCents > 0)).toBe(true);
        expect(paychecks[0]?.lines.map((line) => line.expenseName)).toStrictEqual(["Rent", "Groceries"]);
    });

    it("refuses an invalid template and returns its errors", () => {
        expect.hasAssertions();

        const base = householdState();
        const state = withLine(base, {
            ...lineById(base, ID.lineRent),
            shares: [{ amountCents: 60_000, participantId: ID.alex }]
        });
        const errors = validateTemplate(state, "exact");

        expect(errors).toContainEqual({
            actualCents: 60_000,
            code: "TEMPLATE_LINE_SHARES_MISMATCH",
            expectedCents: 120_000,
            lineId: ID.lineRent
        });
        expect(generateBudgetMonth(state, "2026-01", "exact")).toStrictEqual({ errors, ok: false });
    });

    it("refuses a template that does not conform to the rounding", () => {
        expect.hasAssertions();

        const state = withIncome(householdState(), ID.samPay, { amountCents: 310_050 });

        expect(generateBudgetMonth(state, "2026-01", "exact").ok).toBe(true);
        expect(generateBudgetMonth(state, "2026-01", "dollar").ok).toBe(false);
    });

    it("copies names, so the snapshot does not depend on later changes", () => {
        expect.hasAssertions();

        const state = householdState();
        const month = generated(state, "2026-01");
        const renamed: MonthlyBudgetState = {
            ...state,
            fixedExpenses: state.fixedExpenses.map((expense) => ({ ...expense, name: `${expense.name} (renamed)` }))
        };
        generated(renamed, "2026-01");

        expect(month.paychecks[0]?.lines[0]?.expenseName).toBe("Rent");
    });

    it("returns errors instead of throwing when an account or a participant does not exist", () => {
        expect.hasAssertions();

        const state = { ...householdState(), accounts: [], participants: [] };
        const result = generateBudgetMonth(state, "2026-01", "exact");

        expect(result).toStrictEqual({ errors: validateTemplate(state, "exact"), ok: false });
        expect(validateTemplate(state, "exact")).toStrictEqual(
            expect.arrayContaining([
                {
                    accountId: ID.joint,
                    code: "TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT",
                    expenseId: ID.rent,
                    expenseKind: "fixed"
                },
                { code: "TEMPLATE_UNKNOWN_INCOME_PARTICIPANT", incomeId: ID.samPay, participantId: ID.sam }
            ])
        );
    });

    it("generates an empty month for an empty household", () => {
        expect.hasAssertions();
        expect(
            generated(
                {
                    accounts: [],
                    fixedExpenses: [],
                    incomes: [],
                    participants: [],
                    template: { lines: [] },
                    variableExpenses: []
                },
                "2026-01"
            )
        ).toStrictEqual({ month: "2026-01", paychecks: [] });
    });
});
