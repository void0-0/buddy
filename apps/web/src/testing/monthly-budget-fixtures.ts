import type { Account, FixedExpense, Income, Participant, TemplateLine, VariableExpense } from "@buddy/contracts";

import type { TemplateData } from "../app/monthly-budget/template/template-grid";

/** Ids of the monthly budget fixtures (UUID v7 shaped, as the API answers). */
export const IDS = {
    account: "0193f5a0-0000-7000-8000-0000000000c1",
    alex: "0193f5a0-0000-7000-8000-0000000000b1",
    groceries: "0193f5a0-0000-7000-8000-0000000000e2",
    groceriesLine: "0193f5a0-0000-7000-8000-0000000000f2",
    household: "0193f5a0-0000-7000-8000-0000000000a1",
    pay: "0193f5a0-0000-7000-8000-0000000000d2",
    rent: "0193f5a0-0000-7000-8000-0000000000e1",
    rentLine: "0193f5a0-0000-7000-8000-0000000000f1",
    salary: "0193f5a0-0000-7000-8000-0000000000d1",
    sam: "0193f5a0-0000-7000-8000-0000000000b2"
} as const;

export const ALEX: Participant = { householdId: IDS.household, id: IDS.alex, name: "Alex", sortOrder: 0 };
export const SAM: Participant = { householdId: IDS.household, id: IDS.sam, name: "Sam", sortOrder: 1 };
export const JOINT: Account = { householdId: IDS.household, id: IDS.account, name: "Joint", note: null };

/** Alex: a monthly salary of $2,000 on the 1st. */
export const SALARY: Income = {
    amountCents: 200_000,
    householdId: IDS.household,
    id: IDS.salary,
    name: "Salary",
    participantId: IDS.alex,
    schedule: { kind: "first" }
};

/** Sam: $1,500 every two weeks. */
export const PAY: Income = {
    amountCents: 150_000,
    householdId: IDS.household,
    id: IDS.pay,
    name: "Pay",
    participantId: IDS.sam,
    schedule: { anchorDate: "2026-01-09", kind: "biweekly" }
};

/** Rent: $1,000 on the 1st. */
export const RENT: FixedExpense = {
    accountId: IDS.account,
    amountCents: 100_000,
    dueDay: { day: 1, kind: "day" },
    householdId: IDS.household,
    id: IDS.rent,
    name: "Rent"
};

/** Groceries: $400, no due date. */
export const GROCERIES: VariableExpense = {
    accountId: IDS.account,
    amountCents: 40_000,
    dueDay: null,
    householdId: IDS.household,
    id: IDS.groceries,
    name: "Groceries"
};

/** A balanced rent line: Alex $500 from the salary, Sam $500 from both paychecks. */
export const BALANCED_RENT_LINE: TemplateLine = {
    contributions: [
        { amountCents: 50_000, incomeId: IDS.salary, occurrenceIndex: 0 },
        { amountCents: 25_000, incomeId: IDS.pay, occurrenceIndex: 0 },
        { amountCents: 25_000, incomeId: IDS.pay, occurrenceIndex: 1 }
    ],
    expenseId: IDS.rent,
    expenseKind: "fixed",
    id: IDS.rentLine,
    shares: [
        { amountCents: 50_000, participantId: IDS.alex },
        { amountCents: 50_000, participantId: IDS.sam }
    ]
};

/** An empty groceries line (every amount at 0, as the API reads a new line). */
export const EMPTY_GROCERIES_LINE: TemplateLine = {
    contributions: [],
    expenseId: IDS.groceries,
    expenseKind: "variable",
    id: IDS.groceriesLine,
    shares: []
};

/** The template editor data of the fixtures, with the given lines (balanced rent and empty groceries by default). */
export function templateData(
    lines: readonly TemplateLine[] = [BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE],
    version = 3
): TemplateData {
    return {
        accounts: [JOINT],
        fixedExpenses: [RENT],
        incomes: [SALARY, PAY],
        participants: [SAM, ALEX],
        template: { householdId: IDS.household, lines: [...lines], validation: [], version },
        variableExpenses: [GROCERIES]
    };
}
