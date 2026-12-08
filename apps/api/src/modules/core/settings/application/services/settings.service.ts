import type { EffectiveSettings, SettingScope, SettingsResponse, UpdateSettingsRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { settingLayerScopes } from "../../domain/setting-layer-scopes";
import type { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsResolver } from "../../domain/settings-resolver";
import { SettingsRepository } from "../repositories/settings.repository";

/**
 * Use cases of the layered settings. A scope's effective settings resolve through its layer, then the more general
 * ones (`module:<id>` → `app` → code defaults). Every change is pushed to the app room.
 */
@Injectable()
export class SettingsService {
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
     * change are written, and the change is published only if there is one.
     */
    public async update(scope: SettingScope, request: UpdateSettingsRequest): Promise<SettingsResponse> {
        return this.transactionsFactory.spawn(async (transaction) => {
            const [layer, ...moreGeneralLayers] = await this.settingsRepository.findLayers(settingLayerScopes(scope), {
                transaction
            });
            if (!isDefined(layer)) {
                throw new Error(`No settings layer was read for ${scope}`);
            }

            const changes = layer.changesFrom(request.values);
            if (Object.keys(changes).length > 0) {
                await this.settingsRepository.saveChanges(scope, changes, { transaction });
                this.realtimeEventPublisher.publish({ action: "updated", entity: "setting", id: scope }, transaction);
            }
            const changed = layer.withChanges(changes);
            return this.toResponse(scope, [changed, ...moreGeneralLayers]);
        });
    }

    private toResponse(scope: SettingScope, layers: readonly SettingsLayer[]): SettingsResponse {
        return {
            effective: this.resolver.resolve(layers.map((layer) => layer.values)),
            scope,
            values: layers[0]?.values ?? {}
        };
    }
}
