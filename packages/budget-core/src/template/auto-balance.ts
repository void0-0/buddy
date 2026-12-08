import { AutoBalanceIssueCode } from "@buddy/contracts";
import type {
    AmountRounding,
    AutoBalanceIssue,
    AutoBalanceOptions,
    AutoBalanceProposal,
    TemplateContribution,
    TemplateLine,
    TemplateLineAmounts
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { largestRemainderInSteps } from "../allocation/largest-remainder.js";
import { plannedPaycheckCount } from "../dates/occurrences-in-month.js";
import { roundingStep } from "../rounding/rounding.js";
import type { IncomeState, MonthlyBudgetState, ParticipantState } from "../state.js";

interface LineBalance {
    readonly issues: AutoBalanceIssue[];
    readonly line?: TemplateLineAmounts;
}

interface PaycheckOccurrence {
    readonly income: IncomeState;
    readonly occurrenceIndex: number;
}

/**
 * Drafts template amounts, for one line or the whole template. It returns a proposal and saves nothing: applying it
 * replaces the lines' amounts, which stay editable by hand.
 *
 * For each line:
 * 1. the kept participants keep their current share and contributions;
 * 2. the rest of the expense amount is split among the other participants, in proportion to their planned monthly
 *    income (`prorata`, a biweekly income counting two paychecks) or in equal parts (`equal`);
 * 3. each of those participants' share is split across their planned paycheck occurrences, in proportion to the
 *    paycheck amounts.
 *
 * Every split works in units of the rounding step with the largest remainder method, so the sums stay exact. A line
 * that cannot be balanced is left out of the proposal, with an issue saying why.
 */
export function autoBalance(
    state: MonthlyBudgetState,
    options: AutoBalanceOptions,
    rounding: AmountRounding
): AutoBalanceProposal {
    const step = roundingStep(rounding);

    let lines: readonly TemplateLine[] = state.template.lines;
    if (options.target.kind === "line") {
        const { lineId } = options.target;
        lines = state.template.lines.filter((line) => line.id === lineId);
        if (lines.length === 0) {
            return { issues: [{ code: AutoBalanceIssueCode.AUTO_BALANCE_UNKNOWN_LINE, lineId }], lines: [] };
        }
    }

    const balances = lines.map((line) => balanceLine(line, options, state, step));

    return {
        issues: balances.flatMap((balance) => balance.issues),
        lines: balances.map((balance) => balance.line).filter(isDefined)
    };
}

/**
 * Splits each distributed participant's share across their planned paycheck occurrences, in proportion to the
 * paycheck amounts. A kept participant's contributions are kept as they are.
 */
function balanceContributions(
    line: TemplateLine,
    shares: ReadonlyMap<string, number>,
    keptIds: ReadonlySet<string>,
    state: MonthlyBudgetState,
    step: number
): { contributions: TemplateContribution[]; issues: AutoBalanceIssue[] } {
    const occurrences = plannedOccurrences(state.incomes);
    const amounts = new Map<PaycheckOccurrence, number>();
    const issues: AutoBalanceIssue[] = [];

    for (const participant of state.participants) {
        const own = occurrences.filter(({ income }) => income.participantId === participant.id);
        if (keptIds.has(participant.id)) {
            for (const occurrence of own) {
                amounts.set(occurrence, currentContribution(line, occurrence));
            }
            continue;
        }

        const shareCents = shares.get(participant.id) ?? 0;
        const weights = own.map(({ income }) => income.amountCents);
        if (shareCents > 0 && !weights.some((weight) => weight > 0)) {
            issues.push({
                code: AutoBalanceIssueCode.AUTO_BALANCE_PARTICIPANT_WITHOUT_PAYCHECK,
                lineId: line.id,
                participantId: participant.id
            });
        }

        const split =
            shareCents > 0 && weights.some((weight) => weight > 0)
                ? largestRemainderInSteps(shareCents, weights, step)
                : [];
        for (const [index, occurrence] of own.entries()) {
            amounts.set(occurrence, split[index] ?? 0);
        }
    }

    const contributions = occurrences.map((occurrence) => ({
        amountCents: amounts.get(occurrence) ?? 0,
        incomeId: occurrence.income.id,
        occurrenceIndex: occurrence.occurrenceIndex
    }));

    return { contributions, issues };
}

function balanceLine(
    line: TemplateLine,
    options: AutoBalanceOptions,
    state: MonthlyBudgetState,
    step: number
): LineBalance {
    const amount = expenseAmount(line, state);
    if (!isDefined(amount)) {
        // A line without its expense is a template validation error; there is nothing to balance.
        return { issues: [] };
    }

    const keptIds = new Set(options.keptParticipantIds);
    const kept = state.participants.filter((participant) => keptIds.has(participant.id));
    const distributed = state.participants.filter((participant) => !keptIds.has(participant.id));
    const remainder = amount - kept.reduce((total, participant) => total + currentShare(line, participant.id), 0);

    if (remainder < 0) {
        return { issues: [{ code: AutoBalanceIssueCode.AUTO_BALANCE_KEPT_SHARES_EXCEED_AMOUNT, lineId: line.id }] };
    }
    if (distributed.length === 0) {
        const issues: AutoBalanceIssue[] =
            remainder > 0
                ? [{ code: AutoBalanceIssueCode.AUTO_BALANCE_NO_PARTICIPANT_TO_DISTRIBUTE, lineId: line.id }]
                : [];
        return { issues };
    }

    const weights = participantWeights(distributed, options, state);
    if (!weights.some((weight) => weight > 0)) {
        return { issues: [{ code: AutoBalanceIssueCode.AUTO_BALANCE_NO_PLANNED_INCOME, lineId: line.id }] };
    }

    const distributedShares = largestRemainderInSteps(remainder, weights, step);
    const shares = new Map<string, number>([
        ...kept.map((participant): [string, number] => [participant.id, currentShare(line, participant.id)]),
        ...distributed.map((participant, index): [string, number] => [participant.id, distributedShares[index] ?? 0])
    ]);

    const { contributions, issues } = balanceContributions(line, shares, keptIds, state, step);

    return {
        issues,
        line: {
            contributions,
            id: line.id,
            shares: state.participants.map((participant) => ({
                amountCents: shares.get(participant.id) ?? 0,
                participantId: participant.id
            }))
        }
    };
}

function currentContribution(line: TemplateLine, occurrence: PaycheckOccurrence): number {
    return line.contributions
        .filter(
            (contribution) =>
                contribution.incomeId === occurrence.income.id &&
                contribution.occurrenceIndex === occurrence.occurrenceIndex
        )
        .reduce((total, contribution) => total + contribution.amountCents, 0);
}

function currentShare(line: TemplateLine, participantId: string): number {
    return line.shares
        .filter((share) => share.participantId === participantId)
        .reduce((total, share) => total + share.amountCents, 0);
}

function expenseAmount(line: TemplateLine, state: MonthlyBudgetState): number | undefined {
    const expenses = line.expenseKind === "fixed" ? state.fixedExpenses : state.variableExpenses;
    return expenses.find((expense) => expense.id === line.expenseId)?.amountCents;
}

function participantWeights(
    participants: readonly ParticipantState[],
    options: AutoBalanceOptions,
    state: MonthlyBudgetState
): number[] {
    return participants.map((participant) =>
        options.distribution === "equal" ? 1 : plannedMonthlyIncome(participant, state)
    );
}

/** A participant's planned monthly income: every planned paycheck, so twice the amount of a biweekly income. */
function plannedMonthlyIncome(participant: ParticipantState, state: MonthlyBudgetState): number {
    return plannedOccurrences(state.incomes)
        .filter(({ income }) => income.participantId === participant.id)
        .reduce((total, { income }) => total + income.amountCents, 0);
}

function plannedOccurrences(incomes: readonly IncomeState[]): PaycheckOccurrence[] {
    return incomes.flatMap((income) =>
        Array.from({ length: plannedPaycheckCount(income.schedule) }, (_, occurrenceIndex) => ({
            income,
            occurrenceIndex
        }))
    );
}
