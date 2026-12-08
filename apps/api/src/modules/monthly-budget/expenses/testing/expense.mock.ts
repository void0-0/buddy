import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { FixedExpense } from "../domain/fixed-expense.domain";
import { VariableExpense } from "../domain/variable-expense.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const ACCOUNT_ID = "019b0e2a-92a3-74b5-80c1-3c4d5e6f7081";

export const OTHER_ACCOUNT_ID = "019b0e2a-f809-7a1b-86c7-92a3b4c5d6e7";

export const FIXED_EXPENSE_ID = "019b0e2a-d6e7-78f9-84a5-708192a3b4c5";

export const VARIABLE_EXPENSE_ID = "019b0e2a-e7f8-790a-85b6-8192a3b4c5d6";

/** A fixed expense due on the 1st, paid to `ACCOUNT_ID`, in the `HOUSEHOLD_ID` household, unless overridden. */
export function fixedExpenseFixture(overrides: Partial<FixedExpense> = {}): FixedExpense {
    return transformToDomain(FixedExpense, {
        accountId: ACCOUNT_ID,
        amountCents: 120_000,
        dueDay: { day: 1, kind: "day" },
        householdId: HOUSEHOLD_ID,
        id: FIXED_EXPENSE_ID,
        name: "Rent",
        ...overrides
    });
}

/** A variable expense without due day, paid to `ACCOUNT_ID`, in the `HOUSEHOLD_ID` household, unless overridden. */
export function variableExpenseFixture(overrides: Partial<VariableExpense> = {}): VariableExpense {
    return transformToDomain(VariableExpense, {
        accountId: ACCOUNT_ID,
        amountCents: 60_000,
        dueDay: null,
        householdId: HOUSEHOLD_ID,
        id: VARIABLE_EXPENSE_ID,
        name: "Groceries",
        ...overrides
    });
}
