import { APP_SETTING_SCOPE, householdModuleSettingScope, householdSettingScope, MODULE_IDS } from "@buddy/contracts";
import type { EntityId, ModuleId, SettingScope } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import type { EffectiveSettingsChange } from "../../../../../common/settings/effective-settings-change-hooks";
import { settingLayerScopes } from "../../domain/setting-layer-scopes";
import { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsResolver } from "../../domain/settings-resolver";
import type { SettingChanges } from "../../domain/types/setting-changes.type";
import { SettingsRepository } from "../repositories/settings.repository";

/**
 * What a change of one settings layer does to the effective settings of each module of some households: the settings
 * change applies it, the rounding impact preview previews it.
 */
@Injectable()
export class EffectiveSettingsChangesService {
    private readonly resolver = new SettingsResolver();

    constructor(private readonly settingsRepository: SettingsRepository) {}

    /**
     * For each household and each of `moduleIds` (every module by default), the effective settings before and after
     * `changes` are applied to `layer`. Each household's layers are read with `options` (`FOR SHARE` in the
     * transaction saving the change).
     */
    public async compute(
        layer: SettingsLayer,
        changes: SettingChanges,
        householdIds: readonly EntityId[],
        options: LockingRepositoryOptions = {},
        moduleIds: readonly ModuleId[] = MODULE_IDS
    ): Promise<EffectiveSettingsChange[]> {
        const changed = layer.withChanges(changes);
        const result: EffectiveSettingsChange[] = [];
        for (const householdId of householdIds) {
            const scopes: SettingScope[] = [
                ...moduleIds.map((moduleId) => householdModuleSettingScope(householdId, moduleId)),
                householdSettingScope(householdId),
                APP_SETTING_SCOPE
            ];
            const layers = await this.settingsRepository.findLayers(scopes, options);
            for (const moduleId of moduleIds) {
                const chain = this.chainOf(householdId, moduleId, layers);
                result.push({
                    after: this.resolver.resolve(
                        chain.map((candidate) => (candidate.scope === layer.scope ? changed : candidate).values)
                    ),
                    before: this.resolver.resolve(chain.map((candidate) => candidate.values)),
                    householdId,
                    moduleId
                });
            }
        }
        return result;
    }

    /** The layers a household's module resolves through, the most specific first. */
    private chainOf(householdId: EntityId, moduleId: ModuleId, layers: readonly SettingsLayer[]): SettingsLayer[] {
        return settingLayerScopes(householdModuleSettingScope(householdId, moduleId)).map(
            (scope) => layers.find((candidate) => candidate.scope === scope) ?? SettingsLayer.empty(scope)
        );
    }
}
