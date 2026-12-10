import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideLanguages } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";

import { LanguageService } from "../i18n/language.service";
import { LANGUAGES } from "../i18n/languages";

/** Side navigation menu choosing the UI language. */
@Component({
    selector: "buddy-language-menu",
    imports: [HlmButton, HlmDropdownMenuImports, NgIcon, TranslocoPipe],
    templateUrl: "./language-menu.component.html",
    providers: [provideIcons({ lucideLanguages })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class LanguageMenuComponent {
    protected readonly languageService = inject(LanguageService);
    protected readonly languages = LANGUAGES;
}
