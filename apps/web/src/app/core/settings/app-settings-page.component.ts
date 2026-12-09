import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronRight, lucideHouse, lucideKeyboard } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { HouseholdContextService } from "../households/household-context.service";
import { PreferencesPanelComponent } from "../layout/preferences-panel.component";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { RoundingSettingComponent } from "./rounding-setting.component";
import type { SettingsLayerRef } from "./rounding-setting.component";

/**
 * "App settings": the global layer of the settings (the amount rounding every household inherits unless its own
 * settings, or its modules', override it), the links to the current household's settings and to each module's, and
 * this browser's preferences.
 */
@Component({
    selector: "buddy-app-settings-page",
    imports: [
        HlmButton,
        HlmCardImports,
        NgIcon,
        PreferencesPanelComponent,
        RoundingSettingComponent,
        RouterLink,
        TranslocoPipe
    ],
    templateUrl: "./app-settings-page.component.html",
    providers: [provideIcons({ lucideChevronRight, lucideHouse, lucideKeyboard })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-8" }
})
export class AppSettingsPageComponent {
    protected readonly modules = inject(BUDDY_MODULES);
    protected readonly shortcuts = inject(KeyboardShortcuts);

    protected readonly household = inject(HouseholdContextService).current;
    protected readonly appLayer: SettingsLayerRef = { kind: "app" };
}
