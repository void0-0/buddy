import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from "@angular/router";
import type { IsActiveMatchOptions } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronDown, lucideKeyboard, lucidePanelLeftClose, lucidePanelLeftOpen } from "@ng-icons/lucide";
import { isDefined } from "@recursyve/nice-ts-utils";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmTooltipImports } from "@spartan-ng/helm/tooltip";
import { filter, map } from "rxjs";

import { BudouMarkComponent } from "../budou/budou-mark.component";
import { HouseholdSelectorComponent } from "../layout/household-selector.component";
import { LanguageMenuComponent } from "../layout/language-menu.component";
import { PreferencesMenuComponent } from "../layout/preferences-menu.component";
import { ThemeModeMenuComponent } from "../layout/theme-mode-menu.component";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { HOUSEHOLD_NAV_MODULE, navModuleIdForUrl, navModuleOf, SETTINGS_NAV_MODULE } from "./nav-module";
import type { NavModule } from "./nav-module";
import { SideNavState } from "./side-nav-state.service";

/** A view link is active on its own path only: `/settings` must not light up on `/settings/household`. */
const VIEW_ACTIVE_OPTIONS: IsActiveMatchOptions = {
    fragment: "ignored",
    matrixParams: "ignored",
    paths: "exact",
    queryParams: "ignored"
};

/**
 * The side navigation, the app's main way around: Budou and the home link, the household selector and the preferences
 * on top, then one collapsible entry per module (the installed modules, then the household and the configuration
 * pages) listing its views. It collapses to its icons (names in tooltips, kept for screen readers) and remembers its
 * state ({@link SideNavState}). From `md` up it sits on the left of the page; below `md` it stays collapsed beside the
 * content and, once expanded, covers it over a scrim that closes it, as do Escape and every navigation. The module of
 * the current page opens at each navigation.
 */
@Component({
    selector: "buddy-side-nav",
    imports: [
        BudouMarkComponent,
        HlmButton,
        HlmTooltipImports,
        HouseholdSelectorComponent,
        LanguageMenuComponent,
        NgIcon,
        PreferencesMenuComponent,
        RouterLink,
        RouterLinkActive,
        ThemeModeMenuComponent,
        TranslocoPipe
    ],
    templateUrl: "./side-nav.component.html",
    providers: [provideIcons({ lucideChevronDown, lucideKeyboard, lucidePanelLeftClose, lucidePanelLeftOpen })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        "(document:keydown.escape)": "closeOnEscape($event)",
        class: "fixed inset-y-0 start-0 z-40 md:sticky md:top-0 md:z-30 md:h-dvh md:shrink-0 md:self-start"
    }
})
export class SideNavComponent {
    protected readonly state = inject(SideNavState);
    protected readonly shortcuts = inject(KeyboardShortcuts);
    private readonly router = inject(Router);
    private readonly installedModules = inject(BUDDY_MODULES);

    protected readonly viewActiveOptions = VIEW_ACTIVE_OPTIONS;

    /** The navigation entries: the installed modules, then the household and the configuration pages. */
    protected readonly modules: readonly NavModule[] = [
        ...this.installedModules.map(navModuleOf),
        HOUSEHOLD_NAV_MODULE,
        SETTINGS_NAV_MODULE
    ];

    private readonly url = toSignal(
        this.router.events.pipe(
            filter((event) => event instanceof NavigationEnd),
            map((event) => event.urlAfterRedirects)
        ),
        { initialValue: this.router.url }
    );

    /** The id of the module holding the current page, if any. */
    protected readonly currentModuleId = computed(() => navModuleIdForUrl(this.modules, this.url()));

    constructor() {
        this.revealModuleOf(this.router.url);
        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed(inject(DestroyRef))
            )
            .subscribe((event) => {
                this.revealModuleOf(event.urlAfterRedirects);
                this.state.closeOverlay();
            });
    }

    protected closeOnEscape(event: Event): void {
        if (this.state.overlay() && !event.defaultPrevented) {
            this.state.closeOverlay();
        }
    }

    private revealModuleOf(url: string): void {
        const moduleId = navModuleIdForUrl(this.modules, url);
        if (isDefined(moduleId)) {
            this.state.revealModule(moduleId);
        }
    }
}
