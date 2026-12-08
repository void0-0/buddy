import { DomainErrorCode } from "@buddy/contracts";
import type {
    AmountNotRoundedError,
    AmountRounding,
    AmountTarget,
    RoundingImpact,
    RoundingImpactItem,
    TemplateValidationError
} from "@buddy/contracts";

import type { MonthlyBudgetState } from "../state.js";
import { validateTemplate } from "../template/validate-template.js";
import { ROUNDING_DIRECTIONS } from "./rounding.js";

interface TargetNames {
    readonly expenseName: string | null;
    readonly incomeName: string | null;
    readonly participantName: string | null;
}

/**
 * What switching a household's monthly budget to `newRounding` would do, for the confirmation dialog shown before the
 * setting is saved: the rounding direction of each kind of amount, every amount (incomes, expenses, template shares
 * and contributions) that would no longer conform, with its suggested correction, and whether the template would then
 * be invalid (blocking the next budget month generation). Nothing is rewritten.
 */
export function roundingImpact(state: MonthlyBudgetState, newRounding: AmountRounding): RoundingImpact {
    const errors = validateTemplate(state, newRounding);
    const items = errors.filter(isAmountNotRounded).map((error): RoundingImpactItem => ({
        amountCents: error.amountCents,
        direction: error.direction,
        suggestedCents: error.suggestedCents,
        target: error.target,
        ...targetNames(error.target, state)
    }));

    return {
        directions: { ...ROUNDING_DIRECTIONS },
        items,
        rounding: newRounding,
        templateWillBeInvalid: errors.length > 0
    };
}

function incomeName(incomeId: string, state: MonthlyBudgetState): string | null {
    return state.incomes.find((income) => income.id === incomeId)?.name ?? null;
}

function isAmountNotRounded(error: TemplateValidationError): error is AmountNotRoundedError {
    return error.code === DomainErrorCode.AMOUNT_NOT_ROUNDED;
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
