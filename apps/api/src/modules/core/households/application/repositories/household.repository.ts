import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { Household } from "../../domain/household.domain";
import type { CreateHouseholdRepositoryAttributes } from "./attributes/create-household.repository-attributes";
import type { UpdateHouseholdRepositoryAttributes } from "./attributes/update-household.repository-attributes";

/** Persistence of the households (port). Soft-deleted households are never returned. */
export abstract class HouseholdRepository {
    /** Number of households, archived ones included. */
    public abstract count(options?: RepositoryOptions): Promise<number>;

    public abstract create(
        attributes: CreateHouseholdRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<Household>;

    /** Every household, archived ones included, by name. */
    public abstract findAll(options?: RepositoryOptions): Promise<Household[]>;

    /** The active (non-archived) households, by name. */
    public abstract findAllActive(options?: RepositoryOptions): Promise<Household[]>;

    /**
     * The active households and the household `id` (archived or not), in a single read. Archiving and deleting lock
     * them all with it (`RowLock.Update`), in one consistent order, so two concurrent operations cannot both see
     * another active household, nor deadlock.
     */
    public abstract findAllActiveOrWithId(id: EntityId, options?: LockingRepositoryOptions): Promise<Household[]>;

    public abstract findById(id: EntityId, options?: LockingRepositoryOptions): Promise<Household | null>;

    /** Soft-deletes the household: it stays in the database and disappears from every read. */
    public abstract softDelete(id: EntityId, options?: RepositoryOptions): Promise<void>;

    public abstract update(
        id: EntityId,
        attributes: UpdateHouseholdRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
