import type {
    AmountRounding,
    BudgetMonthLine,
    BudgetMonthPaycheck,
    IsoDate,
    Month,
    TemplateLine,
    TemplateValidationError
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";
import { compareAsc } from "date-fns";

import { parseIsoDate, parseMonth } from "../dates/calendar.js";
import type { YearMonth } from "../dates/calendar.js";
import { occurrencesInMonth, plannedPaycheckCount } from "../dates/occurrences-in-month.js";
import { resolveDay } from "../dates/resolve-day.js";
import type { IncomeState, MonthlyBudgetState, ParticipantState } from "../state.js";
import { sortTemplateLines } from "../template/template-order.js";
import { validateTemplate } from "../template/validate-template.js";

export type GenerateBudgetMonthResult =
    | { readonly budgetMonth: GeneratedBudgetMonth; readonly ok: true }
    | { readonly errors: TemplateValidationError[]; readonly ok: false };

/** A generated budget month: a denormalized snapshot of the template for one month. */
export interface GeneratedBudgetMonth {
    readonly month: Month;
    readonly paychecks: GeneratedBudgetMonthPaycheck[];
}

/** A transfer of a generated budget month, before it is stored (no id, not paid). */
export type GeneratedBudgetMonthLine = Omit<BudgetMonthLine, "id" | "paid" | "paidAt">;

/** A paycheck of a generated budget month, before it is stored. */
export type GeneratedBudgetMonthPaycheck = Omit<BudgetMonthPaycheck, "id" | "lines"> & {
    readonly lines: GeneratedBudgetMonthLine[];
};

interface RealPaycheck {
    readonly date: IsoDate;
    readonly income: IncomeState;
    readonly incomeOrder: number;
    /** The planned occurrence it funds, or `undefined` for a surplus paycheck (third biweekly paycheck). */
    readonly occurrenceIndex: number | undefined;
    readonly participant: ParticipantState;
}

/**
 * Generates a budget month from the template. It requires a valid template: otherwise it returns the validation
 * errors and generates nothing. It never throws: the validation guarantees every name it copies exists.
 *
 * - One paycheck per real paycheck date of the month, sorted by date (then participant order, then income order).
 * - Under each paycheck, one line per non-zero contribution of its planned occurrence, in template order, with its due
 *   date in the month when the expense has one.
 * - A third biweekly paycheck is a surplus (`isSurplus`), with no lines: the template plans a normal two-paycheck
 *   month.
 *
 * Names are copied (denormalized snapshot): renaming or deleting a resource later never changes the budget month.
 */
export function generateBudgetMonth(
    state: MonthlyBudgetState,
    month: Month,
    rounding: AmountRounding
): GenerateBudgetMonthResult {
    const errors = validateTemplate(state, rounding);
    if (errors.length > 0) {
        return { errors, ok: false };
    }

    const yearMonth = parseMonth(month);
    const lines = sortTemplateLines(state.template.lines, state);
    const paychecks = realPaychecks(state, yearMonth).map((paycheck, sortOrder): GeneratedBudgetMonthPaycheck => ({
        amountCents: paycheck.income.amountCents,
        date: paycheck.date,
        incomeName: paycheck.income.name,
        isSurplus: !isDefined(paycheck.occurrenceIndex),
        lines: paycheckLines(paycheck, lines, state, yearMonth),
        participantName: paycheck.participant.name,
        sortOrder
    }));

    return { budgetMonth: { month, paychecks }, ok: true };
}

function dueDate(line: TemplateLine, state: MonthlyBudgetState, { month, year }: YearMonth): IsoDate | null {
    if (line.expenseKind === "fixed") {
        const expense = state.fixedExpenses.find((candidate) => candidate.id === line.expenseId);
        return isDefined(expense) ? resolveDay(expense.dueDay, year, month) : null;
    }

    const rule = state.variableExpenses.find((candidate) => candidate.id === line.expenseId)?.dueDay;
    return isDefined(rule) ? resolveDay(rule, year, month) : null;
}

/** The expense and account names of a line; `undefined` only for a line the validation rejects. */
function lineNames(
    line: TemplateLine,
    state: MonthlyBudgetState
): { accountName: string; expenseName: string } | undefined {
    const expenses = line.expenseKind === "fixed" ? state.fixedExpenses : state.variableExpenses;
    const expense = expenses.find((candidate) => candidate.id === line.expenseId);
    const account = state.accounts.find((candidate) => candidate.id === expense?.accountId);
    if (!isDefined(expense) || !isDefined(account)) {
        return undefined;
    }

    return { accountName: account.name, expenseName: expense.name };
}

function paycheckLines(
    paycheck: RealPaycheck,
    lines: readonly TemplateLine[],
    state: MonthlyBudgetState,
    yearMonth: YearMonth
): GeneratedBudgetMonthLine[] {
    const { occurrenceIndex } = paycheck;
    if (!isDefined(occurrenceIndex)) {
        return [];
    }

    return lines
        .flatMap((line) => {
            const names = lineNames(line, state);
            if (!isDefined(names)) {
                return [];
            }

            return line.contributions
                .filter(
                    (contribution) =>
                        contribution.incomeId === paycheck.income.id &&
                        contribution.occurrenceIndex === occurrenceIndex &&
                        contribution.amountCents > 0
                )
                .map((contribution) => ({
                    ...names,
                    amountCents: contribution.amountCents,
                    dueDate: dueDate(line, state, yearMonth)
                }));
        })
        .map((line, sortOrder) => ({ ...line, sortOrder }));
}

function realPaychecks(state: MonthlyBudgetState, { month, year }: YearMonth): RealPaycheck[] {
    return state.incomes
        .flatMap((income, incomeOrder) => {
            const participant = state.participants.find((candidate) => candidate.id === income.participantId);
            if (!isDefined(participant)) {
                // Rejected by the validation (TEMPLATE_UNKNOWN_INCOME_PARTICIPANT).
                return [];
            }

            return occurrencesInMonth(income.schedule, year, month).map((date, index): RealPaycheck => ({
                date,
                income,
                incomeOrder,
                occurrenceIndex: index < plannedPaycheckCount(income.schedule) ? index : undefined,
                participant
            }));
        })
        .toSorted(
            (a, b) =>
                compareAsc(parseIsoDate(a.date), parseIsoDate(b.date)) ||
                a.participant.sortOrder - b.participant.sortOrder ||
                a.incomeOrder - b.incomeOrder
        );
}
