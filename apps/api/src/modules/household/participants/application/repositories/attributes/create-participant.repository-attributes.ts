import type { EntityId } from "@buddy/contracts";

export interface CreateParticipantRepositoryAttributes {
    householdId: EntityId;
    id: EntityId;
    name: string;
    sortOrder: number;
}
