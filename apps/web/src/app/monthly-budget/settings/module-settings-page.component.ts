import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { RoundingSettingComponent } from "../../core/settings/rounding-setting.component";
import { MONTHLY_BUDGET_SETTING_SCOPE } from "../shared/monthly-budget-settings.service";

/**
 * "Module settings" of the monthly budget: its own amount rounding, or "inherit from the app". Changing it previews
 * its effects on the incomes, the expenses and the template before saving.
 */
@Component({
    selector: "buddy-module-settings-page",
    imports: [HlmCardImports, RoundingSettingComponent, RouterLink, TranslocoPipe],
    templateUrl: "./module-settings-page.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class ModuleSettingsPageComponent {
    protected readonly scope = MONTHLY_BUDGET_SETTING_SCOPE;
}
