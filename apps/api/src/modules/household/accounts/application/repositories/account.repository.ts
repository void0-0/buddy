import type { EntityId } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { Account } from "../../domain/account.domain";
import type { CreateAccountRepositoryAttributes } from "./attributes/create-account.repository-attributes";
import type { UpdateAccountRepositoryAttributes } from "./attributes/update-account.repository-attributes";
import type { NameLookupOptions } from "./options/name-lookup.options";

/**
 * Persistence of the accounts (port). Every method is scoped by household; soft-deleted accounts are never
 * returned. `create` and `update` throw `AccountNameAlreadyUsedException` when the name is taken.
 */
export abstract class AccountRepository {
    public abstract create(
        attributes: CreateAccountRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<Account>;

    /** Whether another account of the household has this name, case-insensitively. */
    public abstract existsWithName(householdId: EntityId, name: string, options?: NameLookupOptions): Promise<boolean>;

    /** The household's accounts, by name. */
    public abstract findAllByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<Account[]>;

    public abstract findById(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Account | null>;

    /** Soft-deletes an account. */
    public abstract softDelete(householdId: EntityId, id: EntityId, options?: RepositoryOptions): Promise<void>;

    /** Soft-deletes every account of the household (the household is being deleted). */
    public abstract softDeleteByHouseholdId(householdId: EntityId, options?: RepositoryOptions): Promise<void>;

    public abstract update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateAccountRepositoryAttributes,
        options?: RepositoryOptions
    ): Promise<void>;
}
