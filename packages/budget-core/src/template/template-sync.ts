import type { ExpenseKind, TemplateContribution, TemplateLine, TemplateShare } from "@buddy/contracts";

import { plannedPaycheckCount } from "../dates/occurrences-in-month.js";
import type { IncomeState, MonthlyBudgetState } from "../state.js";

/** The expense a template line plans. */
export interface ExpenseRef {
    readonly expenseId: string;
    readonly expenseKind: ExpenseKind;
}

/** What the template follows: its lines mirror the expenses, its shares the participants, its contributions the incomes. */
export type TemplateSyncContext = Pick<MonthlyBudgetState, "fixedExpenses" | "participants" | "variableExpenses"> & {
    readonly incomes: readonly Pick<IncomeState, "id" | "schedule">[];
};

/** The template lines once an expense is created: its new line is appended. */
export function addExpenseLine(
    lines: readonly TemplateLine[],
    id: string,
    expense: ExpenseRef,
    context: TemplateSyncContext
): TemplateLine[] {
    return [...lines, createTemplateLine(id, expense, context)];
}

/**
 * The line of a newly created expense: a share of 0 for every participant and a contribution of 0 for every planned
 * paycheck occurrence. Until its amounts are entered, the line is unbalanced (unless the expense amount is 0).
 */
export function createTemplateLine(id: string, expense: ExpenseRef, context: TemplateSyncContext): TemplateLine {
    return {
        contributions: syncContributions([], context),
        expenseId: expense.expenseId,
        expenseKind: expense.expenseKind,
        id,
        shares: syncShares([], context)
    };
}

/**
 * Brings the template lines in line with the expenses, participants and incomes:
 * - a line whose expense was deleted is removed (and a second line for the same expense too);
 * - an expense without a line gets a new line, with an id from `createLineId`;
 * - a new participant gets a share of 0 in every line, a new income (or a new biweekly occurrence) a contribution of
 *   0; shares and contributions of removed participants, incomes or occurrences are dropped.
 *
 * Amounts are never changed: when an expense amount or an income changes, the line stays unbalanced until it is
 * adjusted (the template validation reports it).
 */
export function reconcileTemplate(
    lines: readonly TemplateLine[],
    context: TemplateSyncContext,
    createLineId: () => string
): TemplateLine[] {
    const kept: TemplateLine[] = [];
    for (const line of lines) {
        if (expenseExists(line, context) && !kept.some((other) => sameExpense(other, line))) {
            kept.push({
                ...line,
                contributions: syncContributions(line.contributions, context),
                shares: syncShares(line.shares, context)
            });
        }
    }

    const expenses: ExpenseRef[] = [
        ...context.fixedExpenses.map((expense) => ({ expenseId: expense.id, expenseKind: "fixed" as const })),
        ...context.variableExpenses.map((expense) => ({ expenseId: expense.id, expenseKind: "variable" as const }))
    ];
    const added = expenses
        .filter((expense) => !kept.some((line) => sameExpense(line, expense)))
        .map((expense) => createTemplateLine(createLineId(), expense, context));

    return [...kept, ...added];
}

/** The template lines once an expense is deleted: its line is removed. */
export function removeExpenseLine(lines: readonly TemplateLine[], expense: ExpenseRef): TemplateLine[] {
    return lines.filter((line) => !sameExpense(line, expense));
}

function expenseExists(expense: ExpenseRef, context: TemplateSyncContext): boolean {
    const expenses = expense.expenseKind === "fixed" ? context.fixedExpenses : context.variableExpenses;
    return expenses.some((candidate) => candidate.id === expense.expenseId);
}

function sameExpense(line: ExpenseRef, expense: ExpenseRef): boolean {
    return line.expenseKind === expense.expenseKind && line.expenseId === expense.expenseId;
}

/**
 * The contributions of a line, one per planned paycheck occurrence (income order, then occurrence): an existing
 * contribution keeps its amount, a new income or occurrence gets 0, a removed income or occurrence is dropped.
 */
function syncContributions(
    contributions: readonly TemplateContribution[],
    context: TemplateSyncContext
): TemplateContribution[] {
    return context.incomes.flatMap((income) =>
        Array.from({ length: plannedPaycheckCount(income.schedule) }, (_, occurrenceIndex) => ({
            amountCents:
                contributions.find(
                    (contribution) =>
                        contribution.incomeId === income.id && contribution.occurrenceIndex === occurrenceIndex
                )?.amountCents ?? 0,
            incomeId: income.id,
            occurrenceIndex
        }))
    );
}

/**
 * The shares of a line, one per participant in participant order: an existing share keeps its amount, a new
 * participant gets 0, a removed participant's share is dropped.
 */
function syncShares(shares: readonly TemplateShare[], context: TemplateSyncContext): TemplateShare[] {
    return context.participants.map((participant) => ({
        amountCents: shares.find((share) => share.participantId === participant.id)?.amountCents ?? 0,
        participantId: participant.id
    }));
}
