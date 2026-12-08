import type { EntityId, Month } from "@buddy/contracts";

export interface CreateBudgetMonthRepositoryAttributes {
    generatedAt: Date;
    householdId: EntityId;
    id: EntityId;
    month: Month;
}
