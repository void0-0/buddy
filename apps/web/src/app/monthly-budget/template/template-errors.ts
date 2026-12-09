import type { TemplateValidationError } from "@buddy/contracts";

/** Formats an amount in cents for a message. */
export type AmountFormatter = (cents: number) => string;

/** A message to show: its Transloco key (`template.errors.<CODE>`) and its parameters, already formatted. */
export interface TemplateErrorMessage {
    readonly key: string;
    readonly params: Readonly<Record<string, number | string>>;
}

/**
 * Where the names of what errors point at are looked up: the editor's `TemplateData`, or the names a rounding impact
 * carries. A missing name shows as `?`.
 */
export interface TemplateNameSource {
    readonly fixedExpenses: readonly Named[];
    readonly incomes: readonly Named[];
    readonly participants: readonly Named[];
    readonly variableExpenses: readonly Named[];
}

/** Something an error can name: an expense, an income or a participant. */
interface Named {
    readonly id: string;
    readonly name: string;
}

/** Names of what errors point at, looked up by id. */
interface Names {
    expense(kind: "fixed" | "variable", id: string): string;
    income(id: string): string;
    participant(id: string): string;
}

/** The message of a template validation error, with the names and amounts it is about. */
export function templateErrorMessage(
    error: TemplateValidationError,
    data: TemplateNameSource,
    formatAmount: AmountFormatter
): TemplateErrorMessage {
    const names = namesOf(data);
    const key = `template.errors.${error.code}`;
    switch (error.code) {
        case "AMOUNT_NOT_ROUNDED": {
            const { target } = error;
            let subject: string;
            switch (target.kind) {
                case "contribution": {
                    subject = names.income(target.incomeId);
                    break;
                }
                case "fixedExpense": {
                    subject = names.expense("fixed", target.expenseId);
                    break;
                }
                case "income": {
                    subject = names.income(target.incomeId);
                    break;
                }
                case "share": {
                    subject = names.participant(target.participantId);
                    break;
                }
                case "variableExpense": {
                    subject = names.expense("variable", target.expenseId);
                    break;
                }
            }
            return {
                key,
                params: {
                    amount: formatAmount(error.amountCents),
                    subject,
                    suggested: formatAmount(error.suggestedCents)
                }
            };
        }
        case "TEMPLATE_CONTRIBUTION_NEGATIVE": {
            return { key, params: { income: names.income(error.incomeId) } };
        }
        case "TEMPLATE_DUPLICATE_CONTRIBUTION":
        case "TEMPLATE_UNKNOWN_INCOME":
        case "TEMPLATE_UNKNOWN_INCOME_PARTICIPANT":
        case "TEMPLATE_UNKNOWN_OCCURRENCE": {
            return { key, params: { income: names.income(error.incomeId) } };
        }
        case "TEMPLATE_DUPLICATE_LINE":
        case "TEMPLATE_MISSING_LINE":
        case "TEMPLATE_UNKNOWN_EXPENSE":
        case "TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT": {
            return { key, params: { expense: names.expense(error.expenseKind, error.expenseId) } };
        }
        case "TEMPLATE_DUPLICATE_SHARE":
        case "TEMPLATE_UNKNOWN_PARTICIPANT": {
            return { key, params: { participant: names.participant(error.participantId) } };
        }
        case "TEMPLATE_LINE_SHARES_MISMATCH": {
            return {
                key,
                params: {
                    actual: formatAmount(error.actualCents),
                    difference: formatAmount(Math.abs(error.expectedCents - error.actualCents)),
                    expected: formatAmount(error.expectedCents)
                }
            };
        }
        case "TEMPLATE_PAYCHECK_OVERALLOCATED": {
            return {
                key,
                params: {
                    allocated: formatAmount(error.allocatedCents),
                    income: names.income(error.incomeId),
                    paycheck: formatAmount(error.paycheckCents)
                }
            };
        }
        case "TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH": {
            return {
                key,
                params: {
                    actual: formatAmount(error.actualCents),
                    expected: formatAmount(error.expectedCents),
                    participant: names.participant(error.participantId)
                }
            };
        }
    }
}

function namesOf(data: TemplateNameSource): Names {
    const find = (items: readonly { id: string; name: string }[], id: string): string =>
        items.find((item) => item.id === id)?.name ?? "?";
    return {
        expense: (kind, id) => find(kind === "fixed" ? data.fixedExpenses : data.variableExpenses, id),
        income: (id) => find(data.incomes, id),
        participant: (id) => find(data.participants, id)
    };
}
