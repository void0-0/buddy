import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideKeyboard, lucideMonitor, lucideMoon, lucideSlidersVertical, lucideSun } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";
import { HlmTooltipImports } from "@spartan-ng/helm/tooltip";

import { LanguageService } from "../i18n/language.service";
import { LANGUAGES } from "../i18n/languages";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { ThemeService } from "../theme/theme.service";
import { THEME_MODE_OPTIONS } from "./theme-mode-options";

/**
 * One icon button for the collapsed side navigation: a menu with the language and color mode choices and the keyboard
 * shortcuts help, which the expanded navigation shows as three buttons.
 */
@Component({
    selector: "buddy-preferences-menu",
    imports: [HlmButton, HlmDropdownMenuImports, HlmTooltipImports, NgIcon, TranslocoPipe],
    templateUrl: "./preferences-menu.component.html",
    providers: [provideIcons({ lucideKeyboard, lucideMonitor, lucideMoon, lucideSlidersVertical, lucideSun })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PreferencesMenuComponent {
    protected readonly languageService = inject(LanguageService);
    protected readonly shortcuts = inject(KeyboardShortcuts);
    protected readonly theme = inject(ThemeService);
    protected readonly languages = LANGUAGES;
    protected readonly modes = THEME_MODE_OPTIONS;
}
