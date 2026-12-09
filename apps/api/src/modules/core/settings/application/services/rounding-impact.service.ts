import { roundingImpact } from "@buddy/budget-core";
import { MONTHLY_BUDGET_MODULE_ID, parseSettingScope } from "@buddy/contracts";
import type { AmountRounding, RoundingImpactRequest, RoundingImpactResponse, SettingScope } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { MonthlyBudgetStateReader } from "../../../../../common/settings/monthly-budget-state-reader";
import { HouseholdsService } from "../../../households/application/services/households.service";
import type { Household } from "../../../households/domain/household.domain";
import { SettingsResolver } from "../../domain/settings-resolver";
import { SettingsRepository } from "../repositories/settings.repository";
import { EffectiveSettingsChangesService } from "./effective-settings-changes.service";

/**
 * Previews what saving an `amountRounding` value in a scope would do to the monthly budget of the households it
 * concerns, before it is saved: the household of a household or household module scope, or every active household for
 * the app scope. Only the households whose monthly budget rounding changes are listed (an app value is not inherited
 * by a household or a module that sets its own). Nothing is written.
 */
@Injectable()
export class RoundingImpactService {
    private readonly resolver = new SettingsResolver();

    constructor(
        private readonly settingsRepository: SettingsRepository,
        private readonly effectiveSettingsChanges: EffectiveSettingsChangesService,
        private readonly householdsService: HouseholdsService,
        private readonly monthlyBudgetStateReader: MonthlyBudgetStateReader
    ) {}

    /**
     * The effective rounding once `request.amountRounding` is stored in `scope` (`null`: inherited), and the rewrite
     * it causes in each household whose monthly budget rounding changes.
     */
    public async preview(scope: SettingScope, request: RoundingImpactRequest): Promise<RoundingImpactResponse> {
        const parsed = parseSettingScope(scope);
        const [layer] = await this.settingsRepository.findLayers([scope]);
        if (!isDefined(layer)) {
            throw new Error(`No settings layer was read for ${scope}`);
        }
        const changes = { amountRounding: request.amountRounding };

        const households: Household[] =
            parsed.kind === "app"
                ? await this.householdsService.listActive()
                : [await this.householdsService.get(parsed.householdId)];
        const effectiveChanges = await this.effectiveSettingsChanges.compute(
            layer,
            changes,
            households.map((household) => household.id),
            {},
            [MONTHLY_BUDGET_MODULE_ID]
        );

        let rounding: AmountRounding = this.resolver.resolve([layer.withChanges(changes).values]).amountRounding;
        if (parsed.kind !== "app") {
            rounding = effectiveChanges[0]?.after.amountRounding ?? rounding;
        }

        const impacts: RoundingImpactResponse["households"] = [];
        for (const change of effectiveChanges) {
            const household = households.find((candidate) => candidate.id === change.householdId);
            if (!isDefined(household) || change.before.amountRounding === change.after.amountRounding) {
                continue;
            }
            impacts.push({
                effectiveBefore: change.before.amountRounding,
                householdId: household.id,
                householdName: household.name,
                impact: roundingImpact(
                    await this.monthlyBudgetStateReader.read(household.id),
                    change.after.amountRounding
                )
            });
        }
        return { households: impacts, rounding };
    }
}
