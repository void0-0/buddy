import { TZDate } from "@date-fns/tz";

import { transformToDomain } from "../../../../common/persistence/transform-to-domain";
import { BudgetMonth, BudgetMonthLine, BudgetMonthPaycheck } from "../domain/budget-month.domain";

export const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";

export const BUDGET_MONTH_ID = "019b0e2a-6f70-7182-8d9e-0f1a2b3c4d5e";

export const PAYCHECK_ID = "019b0e2a-7081-7293-8eaf-1a2b3c4d5e6f";

export const RENT_TRANSFER_ID = "019b0e2a-8192-73a4-8fb0-2b3c4d5e6f70";

export const GROCERIES_TRANSFER_ID = "019b0e2a-92a3-74b5-80c1-3c4d5e6f7081";

/** Generated at 04:00 on March 1st 2026, in Toronto. */
export const GENERATED_AT = new TZDate(2026, 2, 1, 4, 0, "America/Toronto");

/**
 * The March 2026 budget month of `HOUSEHOLD_ID`: Alex's salary paycheck on the 1st, funding rent (800 $) and groceries
 * (400 $), both unpaid, unless overridden.
 */
export function budgetMonthFixture(
    overrides: Partial<BudgetMonth> = {},
    lines: BudgetMonthLine[] = [
        lineFixture(),
        lineFixture({
            amountCents: 40_000,
            dueDate: null,
            expenseName: "Groceries",
            id: GROCERIES_TRANSFER_ID,
            sortOrder: 1
        })
    ]
): BudgetMonth {
    return transformToDomain(BudgetMonth, {
        archivedAt: null,
        generatedAt: GENERATED_AT,
        householdId: HOUSEHOLD_ID,
        id: BUDGET_MONTH_ID,
        month: "2026-03",
        paychecks: [
            transformToDomain(BudgetMonthPaycheck, {
                amountCents: 300_000,
                date: "2026-03-01",
                id: PAYCHECK_ID,
                incomeName: "Salary",
                isSurplus: false,
                lines,
                participantName: "Alex",
                sortOrder: 0
            })
        ],
        ...overrides
    });
}

export function lineFixture(overrides: Partial<BudgetMonthLine> = {}): BudgetMonthLine {
    return transformToDomain(BudgetMonthLine, {
        accountName: "Joint",
        amountCents: 80_000,
        dueDate: "2026-03-01",
        expenseName: "Rent",
        id: RENT_TRANSFER_ID,
        paid: false,
        paidAt: null,
        sortOrder: 0,
        ...overrides
    });
}
