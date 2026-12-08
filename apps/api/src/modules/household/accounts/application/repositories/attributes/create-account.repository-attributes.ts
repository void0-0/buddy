import type { EntityId } from "@buddy/contracts";

export interface CreateAccountRepositoryAttributes {
    householdId: EntityId;
    id: EntityId;
    name: string;
    note: string | null;
}
