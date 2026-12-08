import type { EntityId } from "@buddy/contracts";

export interface CreateTemplateRepositoryAttributes {
    householdId: EntityId;
    id: EntityId;
    version: number;
}
