import type { DayOfMonthRule, EntityId } from "@buddy/contracts";

export interface UpdateFixedExpenseRepositoryAttributes {
    accountId?: EntityId;
    amountCents?: number;
    dueDay?: DayOfMonthRule;
    name?: string;
}
