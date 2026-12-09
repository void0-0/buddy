import type { AmountRounding, TemplateContribution, TemplateLine, TemplateShare } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { largestRemainderInSteps } from "../allocation/largest-remainder.js";
import type { IncomeState, MonthlyBudgetState } from "../state.js";
import { isConforming, ROUNDING_DIRECTIONS, roundingStep, suggest } from "./rounding.js";

/** An income or expense amount a rounding change rewrites. */
export interface AmountRewrite {
    readonly afterCents: number;
    readonly beforeCents: number;
    readonly id: string;
}

/** A template line a rounding change rewrites: every share and contribution of the line, with their new amounts. */
export interface LineRewrite {
    readonly contributions: readonly TemplateContribution[];
    readonly lineId: string;
    readonly shares: readonly TemplateShare[];
}

/** What rounding a household's monthly budget to a rule changes. Only what changes is listed. */
export interface MonthlyBudgetRounding {
    readonly fixedExpenses: readonly AmountRewrite[];
    readonly incomes: readonly AmountRewrite[];
    readonly lines: readonly LineRewrite[];
    readonly variableExpenses: readonly AmountRewrite[];
}

interface RoundingRule {
    readonly rounding: AmountRounding;
    readonly step: number;
}

/** The state once {@link roundMonthlyBudget} is applied to it. */
export function applyMonthlyBudgetRounding(state: MonthlyBudgetState, rounding: AmountRounding): MonthlyBudgetState {
    const changes = roundMonthlyBudget(state, rounding);
    const incomes = afterById(changes.incomes);
    const fixedExpenses = afterById(changes.fixedExpenses);
    const variableExpenses = afterById(changes.variableExpenses);
    const lines = new Map(changes.lines.map((line) => [line.lineId, line]));

    return {
        ...state,
        fixedExpenses: state.fixedExpenses.map((expense) => ({
            ...expense,
            amountCents: fixedExpenses.get(expense.id) ?? expense.amountCents
        })),
        incomes: state.incomes.map((income) => ({
            ...income,
            amountCents: incomes.get(income.id) ?? income.amountCents
        })),
        template: {
            lines: state.template.lines.map((line) => {
                const rewrite = lines.get(line.id);
                return isDefined(rewrite)
                    ? { ...line, contributions: [...rewrite.contributions], shares: [...rewrite.shares] }
                    : line;
            })
        },
        variableExpenses: state.variableExpenses.map((expense) => ({
            ...expense,
            amountCents: variableExpenses.get(expense.id) ?? expense.amountCents
        }))
    };
}

/**
 * Rewrites a household's monthly budget to the rounding rule `rounding`, as the rounding change does:
 * - each income is rounded down, each expense up (`ROUNDING_DIRECTIONS`);
 * - the shares of a line are spread again with the largest remainder method, in units of the step, in proportion to
 *   their current amounts: over the rounded expense when the line was balanced (shares adding up to the expense),
 *   else over their current sum rounded up;
 * - the contributions funding a participant's share follow the same rule, with the share as the target: over the new
 *   share when they added up to the old one, else over their current sum rounded up. Contributions from an income
 *   the household does not have are rounded up one by one.
 *
 * Amounts that all weigh nothing (every share or contribution at 0) stay at 0, and a target of 0 gives 0 everywhere.
 * Amounts that already conform and add up to their target are kept as they are. Pure: returns only what changes.
 */
export function roundMonthlyBudget(state: MonthlyBudgetState, rounding: AmountRounding): MonthlyBudgetRounding {
    const step = roundingStep(rounding);
    const incomes = roundAmounts(state.incomes, rounding, "income");
    const fixedExpenses = roundAmounts(state.fixedExpenses, rounding, "expense");
    const variableExpenses = roundAmounts(state.variableExpenses, rounding, "expense");

    const expenseAmounts = new Map<string, { after: number; before: number }>();
    for (const expense of state.fixedExpenses) {
        expenseAmounts.set(`fixed#${expense.id}`, roundedPair(expense.amountCents, rounding, "expense"));
    }
    for (const expense of state.variableExpenses) {
        expenseAmounts.set(`variable#${expense.id}`, roundedPair(expense.amountCents, rounding, "expense"));
    }
    const incomesById = new Map(state.incomes.map((income) => [income.id, income]));

    const lines = state.template.lines.flatMap((line): LineRewrite[] => {
        const rewrite = roundLine(line, expenseAmounts.get(`${line.expenseKind}#${line.expenseId}`), incomesById, {
            rounding,
            step
        });
        return isDefined(rewrite) ? [rewrite] : [];
    });

    return { fixedExpenses, incomes, lines, variableExpenses };
}

function afterById(rewrites: readonly AmountRewrite[]): Map<string, number> {
    return new Map(rewrites.map((rewrite) => [rewrite.id, rewrite.afterCents]));
}

function amountOf(amount: { readonly amountCents: number }): number {
    return amount.amountCents;
}

/**
 * Spreads `target` over `amounts` in proportion to them, in units of the step. Kept as they are when they already
 * conform and add up to the target; zeros when the target is 0 or when they all weigh nothing.
 */
function redistribute(amounts: readonly number[], target: number, rule: RoundingRule): number[] {
    if (amounts.every((amount) => isConforming(amount, rule.rounding)) && sum(amounts) === target) {
        return [...amounts];
    }
    if (target === 0 || !amounts.some((amount) => amount > 0)) {
        return amounts.map(() => 0);
    }
    return largestRemainderInSteps(target, amounts, rule.step);
}

function roundAmounts(
    resources: readonly { readonly amountCents: number; readonly id: string }[],
    rounding: AmountRounding,
    kind: "expense" | "income"
): AmountRewrite[] {
    return resources.flatMap((resource): AmountRewrite[] => {
        const afterCents = suggest(resource.amountCents, rounding, ROUNDING_DIRECTIONS[kind]);
        return afterCents === resource.amountCents
            ? []
            : [{ afterCents, beforeCents: resource.amountCents, id: resource.id }];
    });
}

function roundedPair(
    amountCents: number,
    rounding: AmountRounding,
    kind: "expense" | "income"
): { after: number; before: number } {
    return { after: suggest(amountCents, rounding, ROUNDING_DIRECTIONS[kind]), before: amountCents };
}

/** The rewrite of one line, or `undefined` when none of its amounts changes. */
function roundLine(
    line: TemplateLine,
    expense: { after: number; before: number } | undefined,
    incomesById: ReadonlyMap<string, IncomeState>,
    rule: RoundingRule
): LineRewrite | undefined {
    const shareAmounts = line.shares.map((share) => share.amountCents);
    const sharesTotal = sum(shareAmounts);
    const sharesTarget =
        isDefined(expense) && sharesTotal === expense.before
            ? expense.after
            : suggest(sharesTotal, rule.rounding, ROUNDING_DIRECTIONS.share);
    const newShareAmounts = redistribute(shareAmounts, sharesTarget, rule);
    const shares = line.shares.map((share, index) => ({ ...share, amountCents: newShareAmounts[index] ?? 0 }));

    const contributionAmounts = line.contributions.map((contribution) => contribution.amountCents);
    const participantIds = new Set(
        line.contributions.flatMap((contribution) => {
            const participantId = incomesById.get(contribution.incomeId)?.participantId;
            return isDefined(participantId) ? [participantId] : [];
        })
    );
    for (const participantId of participantIds) {
        const indexes = line.contributions.flatMap((contribution, index) =>
            incomesById.get(contribution.incomeId)?.participantId === participantId ? [index] : []
        );
        const amounts = indexes.map((index) => line.contributions[index]?.amountCents ?? 0);
        const oldShare = sum(line.shares.filter((share) => share.participantId === participantId).map(amountOf));
        const newShare = sum(shares.filter((share) => share.participantId === participantId).map(amountOf));
        const target =
            sum(amounts) === oldShare
                ? newShare
                : suggest(sum(amounts), rule.rounding, ROUNDING_DIRECTIONS.contribution);
        const newAmounts = redistribute(amounts, target, rule);
        for (const [position, index] of indexes.entries()) {
            contributionAmounts[index] = newAmounts[position] ?? 0;
        }
    }
    for (const [index, contribution] of line.contributions.entries()) {
        if (!incomesById.has(contribution.incomeId)) {
            contributionAmounts[index] = suggest(
                contribution.amountCents,
                rule.rounding,
                ROUNDING_DIRECTIONS.contribution
            );
        }
    }
    const contributions = line.contributions.map((contribution, index) => ({
        ...contribution,
        amountCents: contributionAmounts[index] ?? 0
    }));

    const changed =
        shares.some((share, index) => share.amountCents !== line.shares[index]?.amountCents) ||
        contributions.some(
            (contribution, index) => contribution.amountCents !== line.contributions[index]?.amountCents
        );
    return changed ? { contributions, lineId: line.id, shares } : undefined;
}

function sum(amounts: readonly number[]): number {
    return amounts.reduce((total, amount) => total + amount, 0);
}
