import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideMonitor, lucideMoon, lucideSun } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";

import { ThemeService } from "../theme/theme.service";
import { THEME_MODE_OPTIONS } from "./theme-mode-options";

/** Side navigation menu choosing the color mode: system, light or dark. */
@Component({
    selector: "buddy-theme-mode-menu",
    imports: [HlmButton, HlmDropdownMenuImports, NgIcon, TranslocoPipe],
    templateUrl: "./theme-mode-menu.component.html",
    providers: [provideIcons({ lucideMonitor, lucideMoon, lucideSun })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ThemeModeMenuComponent {
    protected readonly theme = inject(ThemeService);
    protected readonly options = THEME_MODE_OPTIONS;
    protected readonly current = computed(
        () => THEME_MODE_OPTIONS.find((option) => option.mode === this.theme.mode()) ?? THEME_MODE_OPTIONS[0]
    );
}
