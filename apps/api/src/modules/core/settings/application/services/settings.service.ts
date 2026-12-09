import { parseSettingScope } from "@buddy/contracts";
import type {
    EffectiveSettings,
    EntityId,
    ParsedSettingScope,
    RealtimeEvent,
    SettingScope,
    SettingsResponse,
    UpdateSettingsRequest
} from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { ConcurrentUpdateException } from "../../../../../common/domain/exceptions/concurrent-update.exception";
import { ActiveHouseholdsReader } from "../../../../../common/household-context/active-households-reader";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { EffectiveSettingsChangeHooks } from "../../../../../common/settings/effective-settings-change-hooks";
import type { EffectiveSettingsReader } from "../../../../../common/settings/effective-settings-reader";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { SettingConcurrentUpdateException } from "../../domain/exceptions/setting-concurrent-update.exception";
import { sameSettings } from "../../domain/same-settings";
import { settingLayerScopes } from "../../domain/setting-layer-scopes";
import type { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsResolver } from "../../domain/settings-resolver";
import { SettingsRepository } from "../repositories/settings.repository";
import { EffectiveSettingsChangesService } from "./effective-settings-changes.service";

/**
 * Use cases of the layered settings. A scope's effective settings resolve through its layer, then the more general
 * ones (`household:<id>:module:<module>` → `household:<id>` → `app` → code defaults). A change of a household's layer
 * (or of one of its modules) is pushed to the household room, a change of the app layer to the app room. Deleting a
 * household soft-deletes its layers.
 */
@Injectable()
export class SettingsService implements EffectiveSettingsReader, OnModuleInit {
    private readonly resolver = new SettingsResolver();

    constructor(
        private readonly settingsRepository: SettingsRepository,
        private readonly effectiveSettingsChanges: EffectiveSettingsChangesService,
        private readonly effectiveSettingsChangeHooks: EffectiveSettingsChangeHooks,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly activeHouseholdsReader: ActiveHouseholdsReader,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher
    ) {}

    /**
     * The effective settings of a scope, for the services that apply them (`household:<id>:module:monthly-budget`...).
     * `options` reads the layers in a transaction, under a lock.
     */
    public async effective(scope: SettingScope, options: LockingRepositoryOptions = {}): Promise<EffectiveSettings> {
        const layers = await this.settingsRepository.findLayers(settingLayerScopes(scope), options);
        return this.resolver.resolve(layers.map((layer) => layer.values));
    }

    /** The values stored in the scope's layer, the effective values and what the more general layers give. */
    public async get(scope: SettingScope): Promise<SettingsResponse> {
        const layers = await this.settingsRepository.findLayers(settingLayerScopes(scope));
        return this.toResponse(scope, layers);
    }

    public onModuleInit(): void {
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.settingsRepository.softDeleteByHousehold(householdId, { transaction })
        );
    }

    /**
     * Stores the given values in the scope's layer; `null` removes a key, so it is inherited again. Only the keys that
     * change are written, and the change is published only if there is one. In the same transaction:
     * - a household's layer (or a module's) is only written while the household accepts writes (`lockWritable`);
     * - the scope's rows are read `FOR UPDATE`, so concurrent updates of a scope run one after the other, and the
     *   amount writes (which read the layers `FOR SHARE`) wait for the change;
     * - the households concerned are the household of the scope, or every active household for the app layer (each
     *   locked with `lockWritable`); their layers are read `FOR SHARE`, and the {@link EffectiveSettingsChangeHooks}
     *   run for each of their modules whose effective settings change (the monthly budget rounds its amounts).
     *
     * A conflict that outlasts the transaction retries answers `SETTING_CONCURRENT_UPDATE` (409).
     */
    public async update(scope: SettingScope, request: UpdateSettingsRequest): Promise<SettingsResponse> {
        try {
            return await this.transactionsFactory.spawn(async (transaction) => {
                const parsed = parseSettingScope(scope);
                if (parsed.kind !== "app") {
                    await this.householdContextResolver.lockWritable(parsed.householdId, transaction);
                }
                const [layer] = await this.settingsRepository.findLayers([scope], {
                    lock: RowLock.Update,
                    transaction
                });
                if (!isDefined(layer)) {
                    throw new Error(`No settings layer was read for ${scope}`);
                }
                const moreGeneralLayers = await this.settingsRepository.findLayers(settingLayerScopes(scope).slice(1), {
                    lock: RowLock.Share,
                    transaction
                });

                const changes = layer.changesFrom(request.values);
                if (Object.keys(changes).length === 0) {
                    return this.toResponse(scope, [layer, ...moreGeneralLayers]);
                }

                const householdIds = await this.concernedHouseholds(parsed, transaction);
                const effectiveChanges = await this.effectiveSettingsChanges.compute(layer, changes, householdIds, {
                    lock: RowLock.Share,
                    transaction
                });
                await this.settingsRepository.saveChanges(layer, changes, { transaction });
                for (const change of effectiveChanges.filter(({ after, before }) => !sameSettings(before, after))) {
                    await this.effectiveSettingsChangeHooks.run(change, transaction);
                }
                this.realtimeEventPublisher.publish(this.settingEvent(scope, parsed), transaction);
                return this.toResponse(scope, [layer.withChanges(changes), ...moreGeneralLayers]);
            });
        } catch (error) {
            throw error instanceof ConcurrentUpdateException ? new SettingConcurrentUpdateException() : error;
        }
    }

    /** The households whose effective settings a change of the scope can change, each locked for writing. */
    private async concernedHouseholds(
        parsed: ParsedSettingScope,
        transaction: DatabaseTransactions
    ): Promise<EntityId[]> {
        if (parsed.kind !== "app") {
            return [parsed.householdId];
        }
        const householdIds = await this.activeHouseholdsReader.listActiveIds();
        for (const householdId of householdIds) {
            await this.householdContextResolver.lockWritable(householdId, transaction);
        }
        return householdIds;
    }

    private settingEvent(scope: SettingScope, parsed: ParsedSettingScope): RealtimeEvent {
        return parsed.kind === "app"
            ? { action: "updated", entity: "setting", id: scope }
            : { action: "updated", entity: "setting", householdId: parsed.householdId, id: scope };
    }

    private toResponse(scope: SettingScope, layers: readonly SettingsLayer[]): SettingsResponse {
        return {
            effective: this.resolver.resolve(layers.map((layer) => layer.values)),
            inherited: this.resolver.resolve(layers.slice(1).map((layer) => layer.values)),
            scope,
            values: layers[0]?.values ?? {}
        };
    }
}
