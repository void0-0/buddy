import type { VariableExpense as VariableExpenseResponse } from "@buddy/contracts";

import type { VariableExpense } from "../../domain/variable-expense.domain";

export function toVariableExpenseResponse(expense: VariableExpense): VariableExpenseResponse {
    return {
        accountId: expense.accountId,
        amountCents: expense.amountCents,
        dueDay: expense.dueDay,
        householdId: expense.householdId,
        id: expense.id,
        name: expense.name
    };
}
