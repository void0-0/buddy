import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

/**
 * An expense due on a given day every month (rent, insurance...), transferred to an account of the household. Its
 * amount is a multiple of the monthly budget's rounding step when written.
 */
export class FixedExpense {
    public accountId!: EntityId;
    public amountCents!: number;
    public dueDay!: DayOfMonthRule;
    public householdId!: EntityId;
    public id!: EntityId;
    public name!: string;
}
