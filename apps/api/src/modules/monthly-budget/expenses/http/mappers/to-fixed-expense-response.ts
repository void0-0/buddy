import type { FixedExpense as FixedExpenseResponse } from "@buddy/contracts";

import type { FixedExpense } from "../../domain/fixed-expense.domain";

export function toFixedExpenseResponse(expense: FixedExpense): FixedExpenseResponse {
    return {
        accountId: expense.accountId,
        amountCents: expense.amountCents,
        dueDay: expense.dueDay,
        householdId: expense.householdId,
        id: expense.id,
        name: expense.name
    };
}
