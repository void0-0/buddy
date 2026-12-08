import type { SettingScope } from "@buddy/contracts";

import type { RepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { SettingsLayer } from "../../domain/settings-layer.domain";
import type { SettingChanges } from "../../domain/types/setting-changes.type";

/** Persistence of the settings layers (port): one stored value per scope and key. */
export abstract class SettingsRepository {
    /** The layers of the given scopes, in the same order. A scope without stored values gives an empty layer. */
    public abstract findLayers(scopes: readonly SettingScope[], options?: RepositoryOptions): Promise<SettingsLayer[]>;

    /** Applies changes to the scope's layer: each given value is stored, each `null` key removed, the rest untouched. */
    public abstract saveChanges(
        scope: SettingScope,
        changes: SettingChanges,
        options?: RepositoryOptions
    ): Promise<void>;
}
