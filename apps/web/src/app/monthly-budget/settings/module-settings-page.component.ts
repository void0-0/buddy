import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { HouseholdContextService } from "../../core/households/household-context.service";
import { RoundingSettingComponent } from "../../core/settings/rounding-setting.component";
import type { SettingsLayerRef } from "../../core/settings/rounding-setting.component";

/**
 * "Module settings" of the monthly budget of the current household: its own amount rounding, or "inherit from the
 * household". Changing it previews the amounts it rounds (incomes, expenses and template) before saving. Read-only
 * while the household is archived.
 */
@Component({
    selector: "buddy-module-settings-page",
    imports: [HlmCardImports, RoundingSettingComponent, RouterLink, TranslocoPipe],
    templateUrl: "./module-settings-page.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class ModuleSettingsPageComponent {
    protected readonly household = inject(HouseholdContextService).current;
    protected readonly layer: SettingsLayerRef = { moduleId: MONTHLY_BUDGET_MODULE_ID, kind: "householdModule" };
}
