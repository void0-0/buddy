import { computed, DestroyRef, inject, Service } from "@angular/core";
import { getHouseholdModuleSettings } from "@buddy/api-client";
import { MONTHLY_BUDGET_MODULE_ID, SETTING_DEFAULTS } from "@buddy/contracts";
import type { AmountRounding } from "@buddy/contracts";

import { householdResource } from "../../core/households/household-resource";
import { RealtimeService } from "../../core/realtime/realtime.service";

/**
 * The effective settings of the monthly budget of the current household (its module layer, else the household layer,
 * else the app layer, else the defaults), loaded again when another household becomes current and kept in step with
 * the changes made anywhere: the amount inputs round with {@link rounding} and the template editor validates with it.
 */
@Service()
export class MonthlyBudgetSettings {
    private readonly settings = householdResource(async (api, householdId) =>
        api.invoke(getHouseholdModuleSettings, { householdId, moduleId: MONTHLY_BUDGET_MODULE_ID })
    );

    /** The effective amount rounding (the default until loaded). */
    public readonly rounding = computed<AmountRounding>(() => {
        const settings = this.settings.hasValue() ? this.settings.value() : undefined;
        return settings?.effective.amountRounding ?? SETTING_DEFAULTS.amountRounding;
    });

    /** Whether the effective settings were loaded. */
    public readonly loaded = computed(() => this.settings.hasValue());

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["setting"],
            reload: () => {
                this.settings.reload();
            },
            silent: true
        });
    }

    /** Loads the settings again (after an `AMOUNT_NOT_ROUNDED` answer: the rounding may have changed elsewhere). */
    public reload(): void {
        this.settings.reload();
    }
}
