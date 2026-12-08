import type { DayOfMonthRule, TemplateLine } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { MonthlyBudgetState } from "../state.js";

/** Sort position of a `last` due day: after every exact day. */
const LAST_DAY_SORT_KEY = 32;

const SORT_GROUPS = {
    dated: 1,
    fixed: 0,
    undated: 2,
    unknown: 3
} as const;

type ExpensesState = Pick<MonthlyBudgetState, "fixedExpenses" | "variableExpenses">;

interface LineSortKey {
    readonly day: number;
    readonly group: number;
    readonly name: string;
}

/**
 * The template lines in template order: fixed expenses by due day, then variable expenses with a due day by due day,
 * then variable expenses without a due day by name. A `last` due day sorts after the 31st. Ties are broken by name,
 * then by expense id; lines whose expense is unknown come last.
 */
export function sortTemplateLines<T extends Pick<TemplateLine, "expenseId" | "expenseKind">>(
    lines: readonly T[],
    state: ExpensesState
): T[] {
    return lines
        .map((line) => ({ key: sortKey(line, state), line }))
        .toSorted((a, b) => compareKeys(a.key, b.key) || compareIds(a.line.expenseId, b.line.expenseId))
        .map(({ line }) => line);
}

function compareIds(a: string, b: string): number {
    if (a === b) {
        return 0;
    }
    return a < b ? -1 : 1;
}

function compareKeys(a: LineSortKey, b: LineSortKey): number {
    if (a.group !== b.group) {
        return a.group - b.group;
    }
    if (a.day !== b.day) {
        return a.day - b.day;
    }
    return compareNames(a.name, b.name);
}

function compareNames(a: string, b: string): number {
    return a.localeCompare(b, "en", { sensitivity: "base" });
}

function dayKey(rule: DayOfMonthRule): number {
    return rule.kind === "last" ? LAST_DAY_SORT_KEY : rule.day;
}

function sortKey(line: Pick<TemplateLine, "expenseId" | "expenseKind">, state: ExpensesState): LineSortKey {
    if (line.expenseKind === "fixed") {
        const expense = state.fixedExpenses.find((candidate) => candidate.id === line.expenseId);
        return isDefined(expense)
            ? { day: dayKey(expense.dueDay), group: SORT_GROUPS.fixed, name: expense.name }
            : { day: 0, group: SORT_GROUPS.unknown, name: "" };
    }

    const expense = state.variableExpenses.find((candidate) => candidate.id === line.expenseId);
    if (!isDefined(expense)) {
        return { day: 0, group: SORT_GROUPS.unknown, name: "" };
    }

    return isDefined(expense.dueDay)
        ? { day: dayKey(expense.dueDay), group: SORT_GROUPS.dated, name: expense.name }
        : { day: 0, group: SORT_GROUPS.undated, name: expense.name };
}
