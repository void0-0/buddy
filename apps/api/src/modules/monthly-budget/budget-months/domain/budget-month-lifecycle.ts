import type { BudgetMonthLifecycleState } from "@buddy/budget-core";
import { isDefined } from "@recursyve/nice-ts-utils";
import { formatISO } from "date-fns";

import type { BudgetMonth, BudgetMonthLine } from "./budget-month.domain";

/** {@link toLifecycleState} of a full budget month. */
export function budgetMonthLifecycleState(budgetMonth: BudgetMonth): BudgetMonthLifecycleState {
    return toLifecycleState({
        archivedAt: budgetMonth.archivedAt,
        lines: budgetMonthLines(budgetMonth),
        month: budgetMonth.month
    });
}

/** Every line of a budget month, paycheck by paycheck. */
export function budgetMonthLines(budgetMonth: Pick<BudgetMonth, "paychecks">): BudgetMonthLine[] {
    return budgetMonth.paychecks.flatMap((paycheck) => paycheck.lines);
}

/** What the `@buddy/budget-core` lifecycle rules read from a budget month (or an overview, which lists its lines). */
export function toLifecycleState(
    budgetMonth: Pick<BudgetMonth, "archivedAt" | "month"> & { lines: readonly { id: string; paid: boolean }[] }
): BudgetMonthLifecycleState {
    return {
        archivedAt: isDefined(budgetMonth.archivedAt) ? formatISO(budgetMonth.archivedAt) : null,
        lines: budgetMonth.lines.map(({ id, paid }) => ({ id, paid })),
        month: budgetMonth.month
    };
}
