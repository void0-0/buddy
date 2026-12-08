import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

export interface UpdateVariableExpenseRepositoryAttributes {
    accountId?: EntityId;
    amountCents?: number;
    dueDay?: DayOfMonthRule | null;
    name?: string;
}
