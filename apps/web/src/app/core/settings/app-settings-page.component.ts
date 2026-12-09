import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { APP_SETTING_SCOPE } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronRight, lucideKeyboard } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { PreferencesPanelComponent } from "../layout/preferences-panel.component";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { RoundingSettingComponent } from "./rounding-setting.component";

/**
 * "App settings": the instance-wide layer of the settings (the amount rounding every module inherits unless its own
 * settings override it), the links to each module's settings, and this browser's preferences.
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
    providers: [provideIcons({ lucideChevronRight, lucideKeyboard })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-8" }
})
export class AppSettingsPageComponent {
    protected readonly modules = inject(BUDDY_MODULES);
    protected readonly shortcuts = inject(KeyboardShortcuts);

    protected readonly appScope = APP_SETTING_SCOPE;
}
