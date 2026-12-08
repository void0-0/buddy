import { roundingImpact } from "@buddy/budget-core";
import { MONTHLY_BUDGET_MODULE_ID, moduleSettingScope } from "@buddy/contracts";
import type { RoundingImpactRequest, RoundingImpactResponse, SettingScope } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";

import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { HouseholdsService } from "../../../households/application/services/households.service";
import { settingLayerScopes } from "../../domain/setting-layer-scopes";
import { SettingsResolver } from "../../domain/settings-resolver";
import { SettingsRepository } from "../repositories/settings.repository";

/**
 * Previews what saving an `amountRounding` value in a scope would do to the monthly budget of every active household,
 * before it is saved. Nothing is written.
 */
@Injectable()
export class RoundingImpactService {
    private readonly resolver = new SettingsResolver();

    constructor(
        private readonly settingsRepository: SettingsRepository,
        private readonly householdsService: HouseholdsService,
        private readonly monthlyBudgetStateReader: MonthlyBudgetStateReader
    ) {}

    /**
     * The monthly budget's effective rounding once `request.amountRounding` is stored in `scope` (`null`: inherited),
     * and its impact on each active household. A scope the monthly budget does not resolve through leaves its
     * rounding unchanged.
     */
    public async preview(scope: SettingScope, request: RoundingImpactRequest): Promise<RoundingImpactResponse> {
        const layers = await this.settingsRepository.findLayers(
            settingLayerScopes(moduleSettingScope(MONTHLY_BUDGET_MODULE_ID))
        );
        const changedLayers = layers.map((layer) =>
            layer.scope === scope ? layer.withChanges({ amountRounding: request.amountRounding }) : layer
        );
        const rounding = this.resolver.resolve(changedLayers.map((layer) => layer.values)).amountRounding;

        const households = await this.householdsService.listActive();
        const impacts = await Promise.all(
            households.map(async (household) => ({
                householdId: household.id,
                householdName: household.name,
                impact: roundingImpact(await this.monthlyBudgetStateReader.read(household.id), rounding)
            }))
        );
        return { households: impacts, rounding };
    }
}
