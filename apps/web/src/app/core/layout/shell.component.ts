import type { ElementRef } from "@angular/core";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, Injector, viewChild } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import {
    lucideHouse,
    lucideKeyboard,
    lucideLandmark,
    lucideMenu,
    lucideSettings,
    lucideSettings2,
    lucideUsers
} from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmSeparator } from "@spartan-ng/helm/separator";
import { HlmSheetImports } from "@spartan-ng/helm/sheet";
import { HlmToaster } from "@spartan-ng/helm/sonner";

import { AppConfigService } from "../app-config/app-config.service";
import { BannerOutletComponent } from "../banners/banner-outlet.component";
import { BudouMarkComponent } from "../budou/budou-mark.component";
import { watchArchivedHousehold } from "../households/archived-household-banner";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { RealtimeService } from "../realtime/realtime.service";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { ShortcutsHelpComponent } from "../shortcuts/shortcuts-help.component";
import { ThemeService } from "../theme/theme.service";
import { HouseholdSelectorComponent } from "./household-selector.component";
import { LanguageMenuComponent } from "./language-menu.component";
import { PreferencesPanelComponent } from "./preferences-panel.component";
import { ThemeModeMenuComponent } from "./theme-mode-menu.component";

/**
 * The app frame once a household exists: the header (logo, household selector, module navigation, language and mode
 * menus, settings), a menu sheet on small screens, the global banners, the page, and the toasts. Opening it connects
 * the realtime updates (reloading the instance configuration after a reconnection) and starts the archived-household
 * banner, the keyboard shortcuts and what each module shows on every page (its global banners). The module navigation
 * only shows once more than one module is installed.
 */
@Component({
    selector: "buddy-shell",
    imports: [
        BannerOutletComponent,
        BudouMarkComponent,
        HlmButton,
        HlmSeparator,
        HlmSheetImports,
        HlmToaster,
        HouseholdSelectorComponent,
        LanguageMenuComponent,
        NgIcon,
        PreferencesPanelComponent,
        RouterLink,
        RouterLinkActive,
        RouterOutlet,
        ShortcutsHelpComponent,
        ThemeModeMenuComponent,
        TranslocoPipe
    ],
    templateUrl: "./shell.component.html",
    providers: [
        provideIcons({
            lucideHouse,
            lucideKeyboard,
            lucideLandmark,
            lucideMenu,
            lucideSettings,
            lucideSettings2,
            lucideUsers
        })
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-h-dvh flex-col" }
})
export class ShellComponent {
    protected readonly modules = inject(BUDDY_MODULES);
    protected readonly shortcuts = inject(KeyboardShortcuts);
    protected readonly theme = inject(ThemeService);
    private readonly realtime = inject(RealtimeService);
    private readonly appConfig = inject(AppConfigService);

    private readonly main = viewChild.required<ElementRef<HTMLElement>>("main");

    constructor() {
        const destroyRef = inject(DestroyRef);
        const injector = inject(Injector);
        this.realtime.connect();
        this.realtime.reconnected$.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => {
            void this.appConfig.load();
        });
        watchArchivedHousehold();
        this.shortcuts.start(destroyRef);
        for (const module of this.modules) {
            void module.startInShell?.(injector);
        }
    }

    /** The skip link moves the focus itself: following `#main` alone does not focus it in every browser. */
    protected skipToContent(event: Event): void {
        event.preventDefault();
        this.main().nativeElement.focus();
    }
}
