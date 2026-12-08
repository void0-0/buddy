import { DomainErrorCode } from "@buddy/contracts";
import type {
    AmountNotRoundedError,
    AmountRounding,
    AmountTarget,
    RoundingDirection,
    TemplateLine,
    TemplateValidationError
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { plannedPaycheckCount } from "../dates/occurrences-in-month.js";
import { isConforming, ROUNDING_DIRECTIONS, suggest } from "../rounding/rounding.js";
import type { IncomeState, MonthlyBudgetState } from "../state.js";

/**
 * Validates a household's template against its expenses, participants and incomes, and the effective rounding. The
 * template is valid when the returned list is empty. The rules:
 * - every expense has exactly one line, and every line, share and contribution refers to something that exists;
 * - every income belongs to an existing participant and every expense pays into an existing account, so a valid
 *   template always generates a complete budget month;
 * - for each line, the sum of the shares equals the expense amount;
 * - for each line and participant, the sum of the participant's contributions equals the participant's share;
 * - for each planned paycheck occurrence, the sum of its contributions does not exceed the paycheck amount;
 * - every contribution is zero or positive;
 * - every amount (incomes, expenses, shares, contributions) is a multiple of the rounding step (`AMOUNT_NOT_ROUNDED`,
 *   with a correction rounded down for an income and up for everything else).
 *
 * Errors are listed line by line (template line order), then missing lines, then unknown participants and accounts of
 * incomes and expenses, then paychecks, then the incomes and
 * expenses amounts.
 */
export function validateTemplate(state: MonthlyBudgetState, rounding: AmountRounding): TemplateValidationError[] {
    const incomesById = new Map(state.incomes.map((income) => [income.id, income]));

    return [
        ...validateLines(state, incomesById, rounding),
        ...validateResourceReferences(state),
        ...validatePaychecks(state),
        ...validateResourceRounding(state, rounding)
    ];
}

function amountNotRounded(
    target: AmountTarget,
    amountCents: number,
    rounding: AmountRounding,
    direction: RoundingDirection
): AmountNotRoundedError[] {
    if (isConforming(amountCents, rounding)) {
        return [];
    }

    return [
        {
            amountCents,
            code: DomainErrorCode.AMOUNT_NOT_ROUNDED,
            direction,
            rounding,
            suggestedCents: suggest(amountCents, rounding, direction),
            target
        }
    ];
}

function lineExpenseAmount(line: TemplateLine, state: MonthlyBudgetState): number | undefined {
    const expenses = line.expenseKind === "fixed" ? state.fixedExpenses : state.variableExpenses;
    return expenses.find((expense) => expense.id === line.expenseId)?.amountCents;
}

function occurrenceKey(incomeId: string, occurrenceIndex: number): string {
    return `${incomeId}#${occurrenceIndex}`;
}

function sum(amounts: readonly number[]): number {
    return amounts.reduce((total, amount) => total + amount, 0);
}

function validateContributions(
    line: TemplateLine,
    incomesById: ReadonlyMap<string, IncomeState>
): TemplateValidationError[] {
    const errors: TemplateValidationError[] = [];
    const seen = new Set<string>();

    for (const contribution of line.contributions) {
        const { amountCents, incomeId, occurrenceIndex } = contribution;
        const income = incomesById.get(incomeId);
        const key = occurrenceKey(incomeId, occurrenceIndex);

        if (!isDefined(income)) {
            errors.push({ code: DomainErrorCode.TEMPLATE_UNKNOWN_INCOME, incomeId, lineId: line.id });
        } else if (occurrenceIndex >= plannedPaycheckCount(income.schedule)) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_UNKNOWN_OCCURRENCE,
                incomeId,
                lineId: line.id,
                occurrenceIndex
            });
        } else if (seen.has(key)) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_DUPLICATE_CONTRIBUTION,
                incomeId,
                lineId: line.id,
                occurrenceIndex
            });
        }
        seen.add(key);

        if (amountCents < 0) {
            errors.push({
                amountCents,
                code: DomainErrorCode.TEMPLATE_CONTRIBUTION_NEGATIVE,
                incomeId,
                lineId: line.id,
                occurrenceIndex
            });
        }
    }

    return errors;
}

function validateLineRounding(line: TemplateLine, rounding: AmountRounding): TemplateValidationError[] {
    return [
        ...line.shares.flatMap((share) =>
            amountNotRounded(
                { kind: "share", lineId: line.id, participantId: share.participantId },
                share.amountCents,
                rounding,
                ROUNDING_DIRECTIONS.share
            )
        ),
        ...line.contributions.flatMap((contribution) =>
            amountNotRounded(
                {
                    incomeId: contribution.incomeId,
                    kind: "contribution",
                    lineId: line.id,
                    occurrenceIndex: contribution.occurrenceIndex
                },
                contribution.amountCents,
                rounding,
                ROUNDING_DIRECTIONS.contribution
            )
        )
    ];
}

function validateLines(
    state: MonthlyBudgetState,
    incomesById: ReadonlyMap<string, IncomeState>,
    rounding: AmountRounding
): TemplateValidationError[] {
    const errors: TemplateValidationError[] = [];
    const plannedExpenses = new Set<string>();

    for (const line of state.template.lines) {
        const expenseKey = `${line.expenseKind}#${line.expenseId}`;
        if (!isDefined(lineExpenseAmount(line, state))) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_UNKNOWN_EXPENSE,
                expenseId: line.expenseId,
                expenseKind: line.expenseKind,
                lineId: line.id
            });
        } else if (plannedExpenses.has(expenseKey)) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_DUPLICATE_LINE,
                expenseId: line.expenseId,
                expenseKind: line.expenseKind,
                lineId: line.id
            });
        }
        plannedExpenses.add(expenseKey);

        errors.push(
            ...validateShares(line, state),
            ...validateContributions(line, incomesById),
            ...validateParticipantFunding(line, state, incomesById),
            ...validateLineRounding(line, rounding)
        );
    }

    const missingLines: TemplateValidationError[] = [
        ...state.fixedExpenses
            .filter((expense) => !plannedExpenses.has(`fixed#${expense.id}`))
            .map((expense) => ({
                code: DomainErrorCode.TEMPLATE_MISSING_LINE,
                expenseId: expense.id,
                expenseKind: "fixed" as const
            })),
        ...state.variableExpenses
            .filter((expense) => !plannedExpenses.has(`variable#${expense.id}`))
            .map((expense) => ({
                code: DomainErrorCode.TEMPLATE_MISSING_LINE,
                expenseId: expense.id,
                expenseKind: "variable" as const
            }))
    ];

    return [...errors, ...missingLines];
}

/** For each participant, the sum of their contributions to the line must equal their share. */
function validateParticipantFunding(
    line: TemplateLine,
    state: MonthlyBudgetState,
    incomesById: ReadonlyMap<string, IncomeState>
): TemplateValidationError[] {
    return state.participants.flatMap((participant): TemplateValidationError[] => {
        const shareCents = sum(
            line.shares.filter((share) => share.participantId === participant.id).map((share) => share.amountCents)
        );
        const contributedCents = sum(
            line.contributions
                .filter((contribution) => incomesById.get(contribution.incomeId)?.participantId === participant.id)
                .map((contribution) => contribution.amountCents)
        );

        if (shareCents === contributedCents) {
            return [];
        }

        return [
            {
                actualCents: contributedCents,
                code: DomainErrorCode.TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH,
                expectedCents: shareCents,
                lineId: line.id,
                participantId: participant.id
            }
        ];
    });
}

/** The contributions taken from each planned paycheck occurrence must not exceed its amount. */
function validatePaychecks(state: MonthlyBudgetState): TemplateValidationError[] {
    return state.incomes.flatMap((income) =>
        Array.from({ length: plannedPaycheckCount(income.schedule) }, (_, occurrenceIndex) => {
            const allocatedCents = sum(
                state.template.lines.flatMap((line) =>
                    line.contributions
                        .filter(
                            (contribution) =>
                                contribution.incomeId === income.id && contribution.occurrenceIndex === occurrenceIndex
                        )
                        .map((contribution) => contribution.amountCents)
                )
            );
            return { allocatedCents, occurrenceIndex };
        })
            .filter(({ allocatedCents }) => allocatedCents > income.amountCents)
            .map(({ allocatedCents, occurrenceIndex }): TemplateValidationError => ({
                allocatedCents,
                code: DomainErrorCode.TEMPLATE_PAYCHECK_OVERALLOCATED,
                incomeId: income.id,
                occurrenceIndex,
                paycheckCents: income.amountCents
            }))
    );
}

/** Every income belongs to an existing participant, and every expense pays into an existing account. */
function validateResourceReferences(state: MonthlyBudgetState): TemplateValidationError[] {
    const participantIds = new Set(state.participants.map((participant) => participant.id));
    const accountIds = new Set(state.accounts.map((account) => account.id));
    const expenses = [
        ...state.fixedExpenses.map((expense) => ({ ...expense, expenseKind: "fixed" as const })),
        ...state.variableExpenses.map((expense) => ({ ...expense, expenseKind: "variable" as const }))
    ];

    return [
        ...state.incomes
            .filter((income) => !participantIds.has(income.participantId))
            .map((income): TemplateValidationError => ({
                code: DomainErrorCode.TEMPLATE_UNKNOWN_INCOME_PARTICIPANT,
                incomeId: income.id,
                participantId: income.participantId
            })),
        ...expenses
            .filter((expense) => !accountIds.has(expense.accountId))
            .map((expense): TemplateValidationError => ({
                accountId: expense.accountId,
                code: DomainErrorCode.TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT,
                expenseId: expense.id,
                expenseKind: expense.expenseKind
            }))
    ];
}

function validateResourceRounding(state: MonthlyBudgetState, rounding: AmountRounding): TemplateValidationError[] {
    return [
        ...state.incomes.flatMap((income) =>
            amountNotRounded(
                { incomeId: income.id, kind: "income" },
                income.amountCents,
                rounding,
                ROUNDING_DIRECTIONS.income
            )
        ),
        ...state.fixedExpenses.flatMap((expense) =>
            amountNotRounded(
                { expenseId: expense.id, kind: "fixedExpense" },
                expense.amountCents,
                rounding,
                ROUNDING_DIRECTIONS.expense
            )
        ),
        ...state.variableExpenses.flatMap((expense) =>
            amountNotRounded(
                { expenseId: expense.id, kind: "variableExpense" },
                expense.amountCents,
                rounding,
                ROUNDING_DIRECTIONS.expense
            )
        )
    ];
}

function validateShares(line: TemplateLine, state: MonthlyBudgetState): TemplateValidationError[] {
    const errors: TemplateValidationError[] = [];
    const seen = new Set<string>();

    for (const share of line.shares) {
        if (!state.participants.some((participant) => participant.id === share.participantId)) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_UNKNOWN_PARTICIPANT,
                lineId: line.id,
                participantId: share.participantId
            });
        } else if (seen.has(share.participantId)) {
            errors.push({
                code: DomainErrorCode.TEMPLATE_DUPLICATE_SHARE,
                lineId: line.id,
                participantId: share.participantId
            });
        }
        seen.add(share.participantId);
    }

    const expenseAmount = lineExpenseAmount(line, state);
    const sharesTotal = sum(line.shares.map((share) => share.amountCents));
    if (isDefined(expenseAmount) && sharesTotal !== expenseAmount) {
        errors.push({
            actualCents: sharesTotal,
            code: DomainErrorCode.TEMPLATE_LINE_SHARES_MISMATCH,
            expectedCents: expenseAmount,
            lineId: line.id
        });
    }

    return errors;
}
