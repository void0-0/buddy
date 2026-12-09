import { plannedPaycheckCount } from "@buddy/budget-core";
import type { MonthlyBudgetState } from "@buddy/budget-core";
import type {
    Account,
    DayOfMonthRule,
    ExpenseKind,
    FixedExpense,
    Income,
    Participant,
    TemplateLine,
    TemplateLineAmounts,
    TemplateResponse,
    TemplateValidationError,
    VariableExpense
} from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

/** A participant of a line: their share and the paychecks that fund it. */
export interface LineParticipant {
    /** What their contributions to the line add up to. */
    readonly contributedCents: number;
    readonly contributions: readonly { readonly amountCents: number; readonly column: PaycheckColumn }[];
    readonly participant: Participant;
    readonly shareCents: number;
}

/** A line of the grid: one expense, its participants and its balance. */
export interface LineRow {
    readonly accountName: string | null;
    readonly amountCents: number;
    readonly dueDay: DayOfMonthRule | null;
    readonly expenseKind: ExpenseKind;
    readonly expenseName: string;
    readonly id: string;
    readonly participants: readonly LineParticipant[];
    /** What the shares add up to. */
    readonly sharedCents: number;
}

/** A planned paycheck occurrence of an income: a column of the grid. */
export interface PaycheckColumn {
    /** The contributions taken from it, over every line. */
    readonly allocatedCents: number;
    readonly amountCents: number;
    readonly incomeId: string;
    readonly incomeName: string;
    /** How many paychecks of this income the template plans (`2` for a biweekly income). */
    readonly occurrenceCount: number;
    /** `0`, or `1` for the second paycheck of a biweekly income. */
    readonly occurrenceIndex: number;
    readonly participantId: string;
}

/** Everything the template editor reads for one household. */
export interface TemplateData {
    readonly accounts: readonly Account[];
    readonly fixedExpenses: readonly FixedExpense[];
    readonly incomes: readonly Income[];
    readonly participants: readonly Participant[];
    readonly template: TemplateResponse;
    readonly variableExpenses: readonly VariableExpense[];
}

/** The validation errors, sorted by what they point at in the editor. */
export interface TemplateErrorIndex {
    /** Errors of a share or a contribution cell, by {@link shareKey} / {@link contributionKey}. */
    readonly cells: ReadonlyMap<string, readonly TemplateValidationError[]>;
    /** Errors about the template or the resources, with no line or paycheck to sit next to. */
    readonly general: readonly TemplateValidationError[];
    /** The lines with at least one error, on the line or in one of its cells. */
    readonly invalidLineIds: ReadonlySet<string>;
    /** Errors of a line (its shares, a participant's funding), by line id. */
    readonly lines: ReadonlyMap<string, readonly TemplateValidationError[]>;
    /** Over-allocated paychecks, by {@link occurrenceKey}. */
    readonly paychecks: ReadonlyMap<string, readonly TemplateValidationError[]>;
}

/** The grid of the template editor: its paycheck columns and its lines, in template order. */
export interface TemplateGrid {
    readonly lines: readonly LineRow[];
    readonly paychecks: readonly PaycheckColumn[];
}

/**
 * Builds the grid: one column per planned paycheck occurrence (participants in order, their incomes by name, the
 * second biweekly paycheck after the first), and one row per line in template order, each with every participant's
 * share and the contributions of their own paychecks (a missing amount reads as 0).
 */
export function buildTemplateGrid(data: TemplateData, lines: readonly TemplateLine[]): TemplateGrid {
    const participants = sortParticipants(data.participants);
    const columns = participants.flatMap((participant) =>
        data.incomes
            .filter((income) => income.participantId === participant.id)
            .toSorted((a, b) => a.name.localeCompare(b.name))
            .flatMap((income) => {
                const occurrenceCount = plannedPaycheckCount(income.schedule);
                return Array.from({ length: occurrenceCount }, (_, occurrenceIndex) => ({
                    allocatedCents: sum(
                        lines.flatMap((line) =>
                            line.contributions
                                .filter(
                                    (contribution) =>
                                        contribution.incomeId === income.id &&
                                        contribution.occurrenceIndex === occurrenceIndex
                                )
                                .map((contribution) => contribution.amountCents)
                        )
                    ),
                    amountCents: income.amountCents,
                    incomeId: income.id,
                    incomeName: income.name,
                    occurrenceCount,
                    occurrenceIndex,
                    participantId: participant.id
                }));
            })
    );

    const accountNames = new Map(data.accounts.map((account) => [account.id, account.name]));
    const rows = lines.flatMap((line): LineRow[] => {
        const expense =
            line.expenseKind === "fixed"
                ? data.fixedExpenses.find((candidate) => candidate.id === line.expenseId)
                : data.variableExpenses.find((candidate) => candidate.id === line.expenseId);
        if (!isDefined(expense)) {
            return [];
        }
        const lineParticipants = participants.map((participant): LineParticipant => {
            const contributions = columns
                .filter((column) => column.participantId === participant.id)
                .map((column) => ({
                    amountCents:
                        line.contributions.find(
                            (contribution) =>
                                contribution.incomeId === column.incomeId &&
                                contribution.occurrenceIndex === column.occurrenceIndex
                        )?.amountCents ?? 0,
                    column
                }));
            return {
                contributedCents: sum(contributions.map((contribution) => contribution.amountCents)),
                contributions,
                participant,
                shareCents: line.shares.find((share) => share.participantId === participant.id)?.amountCents ?? 0
            };
        });
        return [
            {
                accountName: accountNames.get(expense.accountId) ?? null,
                amountCents: expense.amountCents,
                dueDay: expense.dueDay,
                expenseKind: line.expenseKind,
                expenseName: expense.name,
                id: line.id,
                participants: lineParticipants,
                sharedCents: sum(lineParticipants.map((lineParticipant) => lineParticipant.shareCents))
            }
        ];
    });

    return { lines: rows, paychecks: columns };
}

/** The key of a contribution cell. */
export function contributionKey(lineId: string, incomeId: string, occurrenceIndex: number): string {
    return `contribution:${lineId}:${occurrenceKey(incomeId, occurrenceIndex)}`;
}

/** Sorts the validation errors by where the editor shows them. */
export function indexTemplateErrors(errors: readonly TemplateValidationError[]): TemplateErrorIndex {
    const cells = new Map<string, TemplateValidationError[]>();
    const lines = new Map<string, TemplateValidationError[]>();
    const paychecks = new Map<string, TemplateValidationError[]>();
    const general: TemplateValidationError[] = [];
    const invalidLineIds = new Set<string>();
    for (const error of errors) {
        if ("lineId" in error) {
            invalidLineIds.add(error.lineId);
        } else if ("target" in error && "lineId" in error.target) {
            invalidLineIds.add(error.target.lineId);
        }
        switch (error.code) {
            case "AMOUNT_NOT_ROUNDED": {
                if (error.target.kind === "share") {
                    push(cells, shareKey(error.target.lineId, error.target.participantId), error);
                } else if (error.target.kind === "contribution") {
                    const { incomeId, lineId, occurrenceIndex } = error.target;
                    push(cells, contributionKey(lineId, incomeId, occurrenceIndex), error);
                } else {
                    general.push(error);
                }
                break;
            }
            case "TEMPLATE_CONTRIBUTION_NEGATIVE": {
                push(cells, contributionKey(error.lineId, error.incomeId, error.occurrenceIndex), error);
                break;
            }
            case "TEMPLATE_DUPLICATE_CONTRIBUTION":
            case "TEMPLATE_DUPLICATE_LINE":
            case "TEMPLATE_DUPLICATE_SHARE":
            case "TEMPLATE_MISSING_LINE":
            case "TEMPLATE_UNKNOWN_EXPENSE":
            case "TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT":
            case "TEMPLATE_UNKNOWN_INCOME":
            case "TEMPLATE_UNKNOWN_INCOME_PARTICIPANT":
            case "TEMPLATE_UNKNOWN_OCCURRENCE":
            case "TEMPLATE_UNKNOWN_PARTICIPANT": {
                general.push(error);
                break;
            }
            case "TEMPLATE_LINE_SHARES_MISMATCH":
            case "TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH": {
                push(lines, error.lineId, error);
                break;
            }
            case "TEMPLATE_PAYCHECK_OVERALLOCATED": {
                push(paychecks, occurrenceKey(error.incomeId, error.occurrenceIndex), error);
                break;
            }
        }
    }
    return { cells, general, invalidLineIds, lines, paychecks };
}

/** The amounts of a line, as a `PUT /template` sends them. */
export function lineAmounts(line: TemplateLineAmounts): TemplateLineAmounts {
    return { contributions: line.contributions, id: line.id, shares: line.shares };
}

/** The saved lines with the local edits applied (an edited line replaces its amounts). */
export function mergeLines(
    lines: readonly TemplateLine[],
    edits: ReadonlyMap<string, TemplateLineAmounts>
): TemplateLine[] {
    return lines.map((line) => {
        const edit = edits.get(line.id);
        return edit === undefined ? line : { ...line, contributions: edit.contributions, shares: edit.shares };
    });
}

/** The state `@buddy/budget-core` validates, with the lines being edited in place of the saved ones. */
export function monthlyBudgetState(data: TemplateData, lines: readonly TemplateLine[]): MonthlyBudgetState {
    return {
        accounts: data.accounts,
        fixedExpenses: data.fixedExpenses,
        incomes: data.incomes,
        participants: sortParticipants(data.participants),
        template: { lines },
        variableExpenses: data.variableExpenses
    };
}

/** The key of a paycheck occurrence. */
export function occurrenceKey(incomeId: string, occurrenceIndex: number): string {
    return `${incomeId}#${occurrenceIndex}`;
}

/** The key of a share cell. */
export function shareKey(lineId: string, participantId: string): string {
    return `share:${lineId}:${participantId}`;
}

/** A line's amounts with one contribution set (added when the paycheck had none). */
export function withContribution<T extends TemplateLineAmounts>(
    line: T,
    incomeId: string,
    occurrenceIndex: number,
    amountCents: number
): T {
    const matches = (contribution: { incomeId: string; occurrenceIndex: number }): boolean =>
        contribution.incomeId === incomeId && contribution.occurrenceIndex === occurrenceIndex;
    const exists = line.contributions.some(matches);
    return {
        ...line,
        contributions: exists
            ? line.contributions.map((contribution) =>
                  matches(contribution) ? { ...contribution, amountCents } : contribution
              )
            : [...line.contributions, { amountCents, incomeId, occurrenceIndex }]
    };
}

/** A line's amounts with one share set (added when the participant had none). */
export function withShare<T extends TemplateLineAmounts>(line: T, participantId: string, amountCents: number): T {
    const exists = line.shares.some((share) => share.participantId === participantId);
    return {
        ...line,
        shares: exists
            ? line.shares.map((share) => (share.participantId === participantId ? { ...share, amountCents } : share))
            : [...line.shares, { amountCents, participantId }]
    };
}

function push(map: Map<string, TemplateValidationError[]>, key: string, error: TemplateValidationError): void {
    map.set(key, [...(map.get(key) ?? []), error]);
}

function sortParticipants(participants: readonly Participant[]): Participant[] {
    return participants.toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

function sum(amounts: readonly number[]): number {
    return amounts.reduce((total, amount) => total + amount, 0);
}
