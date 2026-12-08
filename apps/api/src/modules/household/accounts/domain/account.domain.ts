import type { EntityId } from "@buddy/contracts";

/** A destination account of a household: where the money of an expense is transferred. Names are unique within the household (case-insensitive). */
export class Account {
    public householdId!: EntityId;
    public id!: EntityId;
    public name!: string;
    public note!: string | null;
}
