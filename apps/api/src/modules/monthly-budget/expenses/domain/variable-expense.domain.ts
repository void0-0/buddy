import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

/**
 * A budgeted expense (groceries, gas...), optionally due on a given day (`dueDay`, `null` without one), transferred
 * to an account of the household. Its amount is a multiple of the monthly budget's rounding step when written.
 */
export class VariableExpense {
    public accountId!: EntityId;
    public amountCents!: number;
    public dueDay!: DayOfMonthRule | null;
    public householdId!: EntityId;
    public id!: EntityId;
    public name!: string;
}
