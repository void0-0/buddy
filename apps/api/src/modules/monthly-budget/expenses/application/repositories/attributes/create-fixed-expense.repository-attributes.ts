import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

export interface CreateFixedExpenseRepositoryAttributes {
    accountId: EntityId;
    amountCents: number;
    dueDay: DayOfMonthRule;
    householdId: EntityId;
    id: EntityId;
    name: string;
}
