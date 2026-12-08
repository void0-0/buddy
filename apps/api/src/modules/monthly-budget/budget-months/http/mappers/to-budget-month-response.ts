import type {
    BudgetMonthDetail,
    BudgetMonthListResponse,
    BudgetMonthPaycheck as BudgetMonthPaycheckResponse
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";
import { formatISO } from "date-fns";

import type { BudgetMonthList, BudgetMonthView } from "../../domain/budget-month-views.domain";
import type { BudgetMonthPaycheck } from "../../domain/budget-month.domain";

export function toBudgetMonthDetailResponse(view: BudgetMonthView): BudgetMonthDetail {
    const { budgetMonth } = view;
    return {
        archivedAt: toIsoDateTime(budgetMonth.archivedAt),
        canRegenerate: view.canRegenerate,
        generatedAt: formatISO(budgetMonth.generatedAt),
        householdId: budgetMonth.householdId,
        id: budgetMonth.id,
        month: budgetMonth.month,
        paychecks: budgetMonth.paychecks.map(toPaycheckResponse),
        status: view.status
    };
}

export function toBudgetMonthListResponse(list: BudgetMonthList): BudgetMonthListResponse {
    return {
        defaultMonth: list.defaultMonth,
        months: list.months.map((summary) => ({
            archivedAt: toIsoDateTime(summary.archivedAt),
            generatedAt: formatISO(summary.generatedAt),
            id: summary.id,
            lineCount: summary.lineCount,
            month: summary.month,
            paidLineCount: summary.paidLineCount,
            status: summary.status
        }))
    };
}

function toIsoDateTime(date: Date | null): string | null {
    return isDefined(date) ? formatISO(date) : null;
}

function toPaycheckResponse(paycheck: BudgetMonthPaycheck): BudgetMonthPaycheckResponse {
    return {
        amountCents: paycheck.amountCents,
        date: paycheck.date,
        id: paycheck.id,
        incomeName: paycheck.incomeName,
        isSurplus: paycheck.isSurplus,
        lines: paycheck.lines.map((line) => ({
            accountName: line.accountName,
            amountCents: line.amountCents,
            dueDate: line.dueDate,
            expenseName: line.expenseName,
            id: line.id,
            paid: line.paid,
            paidAt: toIsoDateTime(line.paidAt),
            sortOrder: line.sortOrder
        })),
        participantName: paycheck.participantName,
        sortOrder: paycheck.sortOrder
    };
}
