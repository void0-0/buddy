import type { MonthlyBudgetState } from "@buddy/budget-core";
import type { TemplateLine } from "@buddy/contracts";

import type { MonthlyBudgetResources } from "../application/ports/monthly-budget-resources-reader";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const ALEX_ID = "019b0e2a-8192-73a4-9fb0-2b3c4d5e6f70";

export const SAM_ID = "019b0e2a-a3b4-75c6-81d2-4d5e6f708192";

export const ACCOUNT_ID = "019b0e2a-92a3-74b5-80c1-3c4d5e6f7081";

/** Alex's monthly salary, paid on the 1st. */
export const SALARY_ID = "019b0e2a-b4c5-76d7-82e3-5e6f708192a3";

/** Sam's biweekly wages. */
export const WAGES_ID = "019b0e2a-c5d6-77e8-83f4-6f708192a3b4";

export const RENT_ID = "019b0e2a-d6e7-78f9-84a5-708192a3b4c5";

export const GROCERIES_ID = "019b0e2a-e7f8-790a-85b6-8192a3b4c5d6";

export const RENT_LINE_ID = "019b0e2a-f809-7a1b-86c7-92a3b4c5d6e7";

export const GROCERIES_LINE_ID = "019b0e2a-0a1b-7c2d-87d8-a3b4c5d6e7f8";

/** The groceries line, still at 0 (as created with its expense). */
export function groceriesLineFixture(overrides: Partial<TemplateLine> = {}): TemplateLine {
    return {
        contributions: [
            { amountCents: 0, incomeId: SALARY_ID, occurrenceIndex: 0 },
            { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 0 },
            { amountCents: 0, incomeId: WAGES_ID, occurrenceIndex: 1 }
        ],
        expenseId: GROCERIES_ID,
        expenseKind: "variable",
        id: GROCERIES_LINE_ID,
        shares: [
            { amountCents: 0, participantId: ALEX_ID },
            { amountCents: 0, participantId: SAM_ID }
        ],
        ...overrides
    };
}

/** The rent line, balanced: Alex pays 800 $ from the salary, Sam 400 $ (200 $ from each paycheck). */
export function rentLineFixture(overrides: Partial<TemplateLine> = {}): TemplateLine {
    return {
        contributions: [
            { amountCents: 80_000, incomeId: SALARY_ID, occurrenceIndex: 0 },
            { amountCents: 20_000, incomeId: WAGES_ID, occurrenceIndex: 0 },
            { amountCents: 20_000, incomeId: WAGES_ID, occurrenceIndex: 1 }
        ],
        expenseId: RENT_ID,
        expenseKind: "fixed",
        id: RENT_LINE_ID,
        shares: [
            { amountCents: 80_000, participantId: ALEX_ID },
            { amountCents: 40_000, participantId: SAM_ID }
        ],
        ...overrides
    };
}

/**
 * A household with two participants (Alex, monthly salary of 3 000 $; Sam, biweekly wages of 1 500 $), one account,
 * rent (1 200 $, fixed, due on the 1st) and groceries (600 $, variable, no due day).
 */
export function resourcesFixture(overrides: Partial<MonthlyBudgetResources> = {}): MonthlyBudgetResources {
    return {
        accounts: [{ id: ACCOUNT_ID, name: "Joint" }],
        fixedExpenses: [
            { accountId: ACCOUNT_ID, amountCents: 120_000, dueDay: { day: 1, kind: "day" }, id: RENT_ID, name: "Rent" }
        ],
        incomes: [
            {
                amountCents: 300_000,
                id: SALARY_ID,
                name: "Salary",
                participantId: ALEX_ID,
                schedule: { kind: "first" }
            },
            {
                amountCents: 150_000,
                id: WAGES_ID,
                name: "Wages",
                participantId: SAM_ID,
                schedule: { anchorDate: "2026-01-09", kind: "biweekly" }
            }
        ],
        participants: [
            { id: ALEX_ID, name: "Alex", sortOrder: 0 },
            { id: SAM_ID, name: "Sam", sortOrder: 1 }
        ],
        variableExpenses: [
            { accountId: ACCOUNT_ID, amountCents: 60_000, dueDay: null, id: GROCERIES_ID, name: "Groceries" }
        ],
        ...overrides
    };
}

/** The monthly budget state of the fixtures: the resources and the template. */
export function stateFixture(
    lines: readonly TemplateLine[] = [rentLineFixture(), groceriesLineFixture()]
): MonthlyBudgetState {
    return { ...resourcesFixture(), template: { lines } };
}
