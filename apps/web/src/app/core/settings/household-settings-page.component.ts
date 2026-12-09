import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronRight } from "@ng-icons/lucide";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { HouseholdContextService } from "../households/household-context.service";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { RoundingSettingComponent } from "./rounding-setting.component";
import type { SettingsLayerRef } from "./rounding-setting.component";

/**
 * "Household settings": the settings layer of the current household (the amount rounding its modules inherit unless
 * their own settings override it, or "inherit from the app"), with the links to the app settings and to each
 * module's settings. Read-only while the household is archived.
 */
@Component({
    selector: "buddy-household-settings-page",
    imports: [HlmCardImports, NgIcon, RoundingSettingComponent, RouterLink, TranslocoPipe],
    templateUrl: "./household-settings-page.component.html",
    providers: [provideIcons({ lucideChevronRight })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class HouseholdSettingsPageComponent {
    protected readonly household = inject(HouseholdContextService).current;
    protected readonly modules = inject(BUDDY_MODULES);
    protected readonly layer: SettingsLayerRef = { kind: "household" };
}
