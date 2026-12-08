import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

export interface CreateVariableExpenseRepositoryAttributes {
    accountId: EntityId;
    amountCents: number;
    dueDay: DayOfMonthRule | null;
    householdId: EntityId;
    id: EntityId;
    name: string;
}
