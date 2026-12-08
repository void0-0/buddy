import type { EntityId } from "@buddy/contracts";

/**
 * Decides whether a connection may follow a household's room (port). The households module provides the adapter, so
 * the realtime layer does not depend on it.
 */
export abstract class HouseholdRoomAccess {
    /** Whether the household exists. An archived household can still be followed: it is consulted read-only. */
    public abstract canJoin(householdId: EntityId): Promise<boolean>;
}
