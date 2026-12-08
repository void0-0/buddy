import type { EffectiveSettings, SettingScope, SettingsResponse, UpdateSettingsRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { ConcurrentUpdateException } from "../../../../../common/domain/exceptions/concurrent-update.exception";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { SettingConcurrentUpdateException } from "../../domain/exceptions/setting-concurrent-update.exception";
import { settingLayerScopes } from "../../domain/setting-layer-scopes";
import type { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsResolver } from "../../domain/settings-resolver";
import { SettingsRepository } from "../repositories/settings.repository";

/**
 * Use cases of the layered settings. A scope's effective settings resolve through its layer, then the more general
 * ones (`module:<id>` → `app` → code defaults). Every change is pushed to the app room.
 */
@Injectable()
export class SettingsService implements EffectiveSettingsReader {
    private readonly resolver = new SettingsResolver();

    constructor(
        private readonly settingsRepository: SettingsRepository,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher
    ) {}

    /** The effective settings of a scope, for the services that apply them (`module:monthly-budget`...). */
    public async effective(scope: SettingScope): Promise<EffectiveSettings> {
        const layers = await this.settingsRepository.findLayers(settingLayerScopes(scope));
        return this.resolver.resolve(layers.map((layer) => layer.values));
    }

    /** The values stored in the scope's layer and the effective values. */
    public async get(scope: SettingScope): Promise<SettingsResponse> {
        const layers = await this.settingsRepository.findLayers(settingLayerScopes(scope));
        return this.toResponse(scope, layers);
    }

    /**
     * Stores the given values in the scope's layer; `null` removes a key, so it is inherited again. Only the keys that
     * change are written, and the change is published only if there is one. The scope's rows are read under lock, so
     * concurrent updates of a scope run one after the other; a conflict that outlasts the transaction retries answers
     * `SETTING_CONCURRENT_UPDATE` (409).
     */
    public async update(scope: SettingScope, request: UpdateSettingsRequest): Promise<SettingsResponse> {
        try {
            return await this.transactionsFactory.spawn(async (transaction) => {
                // Only the scope's own rows are locked: the more general layers are only read.
                const [layer] = await this.settingsRepository.findLayers([scope], {
                    lock: RowLock.Update,
                    transaction
                });
                if (!isDefined(layer)) {
                    throw new Error(`No settings layer was read for ${scope}`);
                }
                const moreGeneralScopes = settingLayerScopes(scope).slice(1);
                const moreGeneralLayers =
                    moreGeneralScopes.length > 0
                        ? await this.settingsRepository.findLayers(moreGeneralScopes, { transaction })
                        : [];

                const changes = layer.changesFrom(request.values);
                if (Object.keys(changes).length > 0) {
                    await this.settingsRepository.saveChanges(layer, changes, { transaction });
                    this.realtimeEventPublisher.publish(
                        { action: "updated", entity: "setting", id: scope },
                        transaction
                    );
                }
                return this.toResponse(scope, [layer.withChanges(changes), ...moreGeneralLayers]);
            });
        } catch (error) {
            throw error instanceof ConcurrentUpdateException ? new SettingConcurrentUpdateException() : error;
        }
    }

    private toResponse(scope: SettingScope, layers: readonly SettingsLayer[]): SettingsResponse {
        return {
            effective: this.resolver.resolve(layers.map((layer) => layer.values)),
            scope,
            values: layers[0]?.values ?? {}
        };
    }
}
