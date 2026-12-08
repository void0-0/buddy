import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../persistence/repository-options";
import type { ParticipantReference } from "./household-resource-references";

/**
 * Reads the participants of a household for the modules that refer to them (port, bound by the global
 * `HouseholdResourcesModule` of `modules/household`). Soft-deleted participants are never returned.
 */
export abstract class ParticipantLookup {
    /**
     * The participant of the household, or `null` (unknown, deleted, or of another household). A write referring to
     * it reads it with `RowLock.Share`, so a concurrent deletion waits for the write (and cascades to what it wrote).
     */
    public abstract find(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<ParticipantReference | null>;

    /** The household's participants, by `sortOrder`, then name. */
    public abstract list(householdId: EntityId, options?: RepositoryOptions): Promise<ParticipantReference[]>;
}
