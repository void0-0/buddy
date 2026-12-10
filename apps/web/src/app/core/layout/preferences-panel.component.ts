import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideMonitor, lucideMoon, lucideSun } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";

import { LanguageService } from "../i18n/language.service";
import { LANGUAGES } from "../i18n/languages";
import { ThemeService } from "../theme/theme.service";
import { THEME_MODE_OPTIONS } from "./theme-mode-options";

/** Language and color mode as segmented buttons, for the app settings page. */
@Component({
    selector: "buddy-preferences-panel",
    imports: [HlmButton, NgIcon, TranslocoPipe],
    templateUrl: "./preferences-panel.component.html",
    providers: [provideIcons({ lucideMonitor, lucideMoon, lucideSun })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-5" }
})
export class PreferencesPanelComponent {
    protected readonly languageService = inject(LanguageService);
    protected readonly theme = inject(ThemeService);
    protected readonly languages = LANGUAGES;
    protected readonly modes = THEME_MODE_OPTIONS;
}
