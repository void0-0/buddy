import type { EntityId, IncomeSchedule } from "@buddy/contracts";

export interface CreateIncomeRepositoryAttributes {
    amountCents: number;
    householdId: EntityId;
    id: EntityId;
    name: string;
    participantId: EntityId;
    schedule: IncomeSchedule;
}
