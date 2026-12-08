import type { EntityId, IncomeSchedule } from "@buddy/contracts";

export interface UpdateIncomeRepositoryAttributes {
    amountCents?: number;
    name?: string;
    participantId?: EntityId;
    schedule?: IncomeSchedule;
}
