import type { Account, FixedExpense, Income, Participant, TemplateLine, VariableExpense } from "@buddy/contracts";

export type AccountState = Pick<Account, "id" | "name">;

export type FixedExpenseState = Pick<FixedExpense, "accountId" | "amountCents" | "dueDay" | "id" | "name">;

export type IncomeState = Pick<Income, "amountCents" | "id" | "name" | "participantId" | "schedule">;

/**
 * Everything the monthly budget rules read for one household: its participants, accounts, incomes, expenses and
 * template. Participants and incomes are listed in display order (participants by `sortOrder`).
 */
export interface MonthlyBudgetState {
    readonly accounts: readonly AccountState[];
    readonly fixedExpenses: readonly FixedExpenseState[];
    readonly incomes: readonly IncomeState[];
    readonly participants: readonly ParticipantState[];
    readonly template: TemplateState;
    readonly variableExpenses: readonly VariableExpenseState[];
}

export type ParticipantState = Pick<Participant, "id" | "name" | "sortOrder">;

export interface TemplateState {
    readonly lines: readonly TemplateLine[];
}

export type VariableExpenseState = Pick<VariableExpense, "accountId" | "amountCents" | "dueDay" | "id" | "name">;
