import { type } from "arktype";

/** The two kinds of expenses a template line can plan. */
export const EXPENSE_KINDS = ["fixed", "variable"] as const;

export const expenseKindSchema = type.enumerated(...EXPENSE_KINDS);

export type ExpenseKind = typeof expenseKindSchema.infer;
