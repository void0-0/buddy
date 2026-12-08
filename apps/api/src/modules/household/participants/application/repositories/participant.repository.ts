import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { Participant } from "../../domain/participant.domain";
import type { CreateParticipantRepositoryAttributes } from "./attributes/create-participant.repository-attributes";
import type { UpdateParticipantRepositoryAttributes } from "./attributes/update-participant.repository-attributes";
import type { NameLookupOptions } from "./options/name-lookup.options";

/**
 * Persistence of the participants (port). Every method is scoped by household; soft-deleted participants are never
 * returned. `create` and `update` throw `ParticipantNameAlreadyUsedException` when the name is taken.
 */
export abstract class ParticipantRepository {
    public abstract create(
        attributes: CreateParticipantRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<Participant>;

    /** Whether another participant of the household has this name, case-insensitively. */
    public abstract existsWithName(householdId: EntityId, name: string, options?: NameLookupOptions): Promise<boolean>;

    /** The household's participants, by `sortOrder`, then name. */
    public abstract findAllByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<Participant[]>;

    public abstract findById(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Participant | null>;

    /**
     * The highest `sortOrder` of the household, `null` without participants. With `RowLock.Update`, concurrent
     * appends wait, so each gets its own next `sortOrder`.
     */
    public abstract findLastSortOrder(
        householdId: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<number | null>;

    /** Soft-deletes a participant. */
    public abstract softDelete(householdId: EntityId, id: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every participant of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateParticipantRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
