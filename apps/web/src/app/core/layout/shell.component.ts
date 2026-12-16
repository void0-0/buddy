import type { ElementRef } from "@angular/core";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, Injector, viewChild } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { RouterOutlet } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmToaster } from "@spartan-ng/helm/sonner";

import { AppConfigService } from "../app-config/app-config.service";
import { BannerOutletComponent } from "../banners/banner-outlet.component";
import { watchArchivedHousehold } from "../households/archived-household-banner";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { SideNavComponent } from "../navigation/side-nav.component";
import { TOAST_CLASSES } from "../notifications/toast-classes";
import { RealtimeService } from "../realtime/realtime.service";
import { KeyboardShortcuts } from "../shortcuts/keyboard-shortcuts.service";
import { ShortcutsHelpComponent } from "../shortcuts/shortcuts-help.component";
import { ThemeService } from "../theme/theme.service";

/**
 * The app frame once a household exists: the side navigation, the global banners, the page, and the toasts. Below
 * `md` the content keeps room for the collapsed navigation. Opening it connects the realtime updates (reloading the
 * instance configuration after a reconnection) and starts the archived-household banner, the keyboard shortcuts and
 * what each module shows on every page (its global banners).
 */
@Component({
    selector: "buddy-shell",
    imports: [BannerOutletComponent, HlmToaster, RouterOutlet, ShortcutsHelpComponent, SideNavComponent, TranslocoPipe],
    templateUrl: "./shell.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-h-dvh" }
})
export class ShellComponent {
    protected readonly theme = inject(ThemeService);
    private readonly modules = inject(BUDDY_MODULES);
    private readonly shortcuts = inject(KeyboardShortcuts);
    private readonly realtime = inject(RealtimeService);
    private readonly appConfig = inject(AppConfigService);

    /** Every toast type in its feedback color, like the banners. */
    protected readonly toastOptions = { classes: TOAST_CLASSES };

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
