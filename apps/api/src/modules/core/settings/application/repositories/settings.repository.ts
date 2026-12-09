import type { EntityId, SettingScope } from "@buddy/contracts";

import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { SettingsLayer } from "../../domain/settings-layer.domain";
import type { SettingChanges } from "../../domain/types/setting-changes.type";

/** Persistence of the settings layers (port): one stored value per scope and key. */
export abstract class SettingsRepository {
    /**
     * The layers of the given scopes, in the same order. A scope without stored values gives an empty layer. With
     * `RowLock.Update`, the scopes' rows (and the index gaps around them) stay locked until the end of the
     * transaction, so two concurrent updates of a scope run one after the other.
     */
    public abstract findLayers(
        scopes: readonly SettingScope[],
        options?: LockingRepositoryOptions
    ): Promise<SettingsLayer[]>;

    /**
     * Applies changes to `layer` (as read in the same transaction, under lock): each given value is stored, each `null` key soft-deleted (setting it again
     * later stores a new value), the rest untouched. Throws `SettingConcurrentUpdateException` when a concurrent
     * request stored the same key first.
     */
    public abstract saveChanges(
        layer: SettingsLayer,
        changes: SettingChanges,
        options?: RepositoryOptions
    ): Promise<void>;

    /**
     * Soft-deletes every row of a household's layers (`household:<id>` and `household:<id>:module:<module>`): the
     * household is being deleted.
     */
    public abstract softDeleteByHousehold(householdId: EntityId, options?: RepositoryOptions): Promise<void>;
}
