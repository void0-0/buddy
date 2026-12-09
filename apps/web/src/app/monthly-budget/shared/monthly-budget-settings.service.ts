import { computed, DestroyRef, inject, resource, Service } from "@angular/core";
import { Api, getSettings } from "@buddy/api-client";
import { MONTHLY_BUDGET_MODULE_ID, moduleSettingScope, SETTING_DEFAULTS } from "@buddy/contracts";
import type { AmountRounding } from "@buddy/contracts";

import { RealtimeService } from "../../core/realtime/realtime.service";

/** The settings layer of the monthly budget module. */
export const MONTHLY_BUDGET_SETTING_SCOPE = moduleSettingScope(MONTHLY_BUDGET_MODULE_ID);

/**
 * The effective settings of the monthly budget (module layer, else the app layer, else the defaults), kept in step
 * with the changes made anywhere: the amount inputs and the template editor validate with {@link rounding}.
 */
@Service()
export class MonthlyBudgetSettings {
    private readonly api = inject(Api);
    private readonly settings = resource({
        loader: async () => this.api.invoke(getSettings, { scope: MONTHLY_BUDGET_SETTING_SCOPE })
    });

    /** The effective amount rounding (the default until loaded). */
    public readonly rounding = computed<AmountRounding>(() =>
        this.settings.hasValue() ? this.settings.value().effective.amountRounding : SETTING_DEFAULTS.amountRounding
    );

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
