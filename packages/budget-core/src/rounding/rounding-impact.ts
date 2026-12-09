import type {
    AmountRounding,
    AmountTarget,
    RoundingImpact,
    RoundingImpactItem,
    TemplateValidationError
} from "@buddy/contracts";

import type { MonthlyBudgetState } from "../state.js";
import { validateTemplate } from "../template/validate-template.js";
import { applyMonthlyBudgetRounding, roundMonthlyBudget } from "./round-monthly-budget.js";
import type { AmountRewrite } from "./round-monthly-budget.js";
import { ROUNDING_DIRECTIONS } from "./rounding.js";

interface TargetNames {
    readonly expenseName: string | null;
    readonly incomeName: string | null;
    readonly participantName: string | null;
}

/** The amount fields of a validation error: left out when telling whether an error already existed. */
const ERROR_AMOUNT_KEYS: ReadonlySet<string> = new Set([
    "actualCents",
    "allocatedCents",
    "amountCents",
    "expectedCents",
    "paycheckCents",
    "suggestedCents"
]);

/**
 * What switching a household's monthly budget to `newRounding` does, for the confirmation dialog shown before the
 * setting is saved: the rounding direction of each kind of amount, every amount the change rewrites
 * ({@link roundMonthlyBudget}: incomes, expenses, template shares and contributions) with its names, the template
 * validation errors the rewritten template has that the current one does not have (an error is the same when its code
 * and what it points at are, whatever its amounts), and whether the rewritten template is invalid (blocking the next
 * budget month generation).
 */
export function roundingImpact(state: MonthlyBudgetState, newRounding: AmountRounding): RoundingImpact {
    const rewrite = roundMonthlyBudget(state, newRounding);
    const changes = [
        ...rewrite.lines.flatMap((line): RoundingImpactItem[] => {
            const before = state.template.lines.find((candidate) => candidate.id === line.lineId);
            return [
                ...line.shares.flatMap((share, index) =>
                    item(
                        { kind: "share", lineId: line.lineId, participantId: share.participantId },
                        before?.shares[index]?.amountCents,
                        share.amountCents,
                        state
                    )
                ),
                ...line.contributions.flatMap((contribution, index) =>
                    item(
                        {
                            incomeId: contribution.incomeId,
                            kind: "contribution",
                            lineId: line.lineId,
                            occurrenceIndex: contribution.occurrenceIndex
                        },
                        before?.contributions[index]?.amountCents,
                        contribution.amountCents,
                        state
                    )
                )
            ];
        }),
        ...rewrite.incomes.flatMap((change) => amountItem({ incomeId: change.id, kind: "income" }, change, state)),
        ...rewrite.fixedExpenses.flatMap((change) =>
            amountItem({ expenseId: change.id, kind: "fixedExpense" }, change, state)
        ),
        ...rewrite.variableExpenses.flatMap((change) =>
            amountItem({ expenseId: change.id, kind: "variableExpense" }, change, state)
        )
    ];

    const errorsBefore = new Set(validateTemplate(state, newRounding).map(errorKey));
    const errorsAfter = validateTemplate(applyMonthlyBudgetRounding(state, newRounding), newRounding);

    return {
        changes,
        directions: { ...ROUNDING_DIRECTIONS },
        newErrors: errorsAfter.filter((error) => !errorsBefore.has(errorKey(error))),
        rounding: newRounding,
        templateWillBeInvalid: errorsAfter.length > 0
    };
}

function amountItem(target: AmountTarget, change: AmountRewrite, state: MonthlyBudgetState): RoundingImpactItem[] {
    return item(target, change.beforeCents, change.afterCents, state);
}

function directionOf(target: AmountTarget): RoundingImpactItem["direction"] {
    switch (target.kind) {
        case "contribution": {
            return ROUNDING_DIRECTIONS.contribution;
        }
        case "fixedExpense":
        case "variableExpense": {
            return ROUNDING_DIRECTIONS.expense;
        }
        case "income": {
            return ROUNDING_DIRECTIONS.income;
        }
        case "share": {
            return ROUNDING_DIRECTIONS.share;
        }
    }
}

/** What an error is about: its fields without its amounts. */
function errorKey(error: TemplateValidationError): string {
    return JSON.stringify(
        Object.entries(error)
            .filter(([key]) => !ERROR_AMOUNT_KEYS.has(key))
            .toSorted(([a], [b]) => a.localeCompare(b))
    );
}

function incomeName(incomeId: string, state: MonthlyBudgetState): string | null {
    return state.incomes.find((income) => income.id === incomeId)?.name ?? null;
}

function item(
    target: AmountTarget,
    beforeCents: number | undefined,
    afterCents: number,
    state: MonthlyBudgetState
): RoundingImpactItem[] {
    if (beforeCents === afterCents) {
        return [];
    }
    return [
        {
            afterCents,
            beforeCents: beforeCents ?? 0,
            direction: directionOf(target),
            target,
            ...targetNames(target, state)
        }
    ];
}

function lineExpenseName(lineId: string, state: MonthlyBudgetState): string | null {
    const line = state.template.lines.find((candidate) => candidate.id === lineId);
    const expenses = line?.expenseKind === "fixed" ? state.fixedExpenses : state.variableExpenses;
    return expenses.find((expense) => expense.id === line?.expenseId)?.name ?? null;
}

function participantName(participantId: string | undefined, state: MonthlyBudgetState): string | null {
    return state.participants.find((participant) => participant.id === participantId)?.name ?? null;
}

function targetNames(target: AmountTarget, state: MonthlyBudgetState): TargetNames {
    switch (target.kind) {
        case "contribution": {
            const income = state.incomes.find((candidate) => candidate.id === target.incomeId);
            return {
                expenseName: lineExpenseName(target.lineId, state),
                incomeName: income?.name ?? null,
                participantName: participantName(income?.participantId, state)
            };
        }
        case "fixedExpense": {
            const name = state.fixedExpenses.find((expense) => expense.id === target.expenseId)?.name ?? null;
            return { expenseName: name, incomeName: null, participantName: null };
        }
        case "income": {
            const income = state.incomes.find((candidate) => candidate.id === target.incomeId);
            return {
                expenseName: null,
                incomeName: incomeName(target.incomeId, state),
                participantName: participantName(income?.participantId, state)
            };
        }
        case "share": {
            return {
                expenseName: lineExpenseName(target.lineId, state),
                incomeName: null,
                participantName: participantName(target.participantId, state)
            };
        }
        case "variableExpense": {
            const name = state.variableExpenses.find((expense) => expense.id === target.expenseId)?.name ?? null;
            return { expenseName: name, incomeName: null, participantName: null };
        }
    }
}
