import { ChangeDetectionStrategy, Component, inject, input, signal } from "@angular/core";
import { Router } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideRefreshCw } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";

import { AppConfigService } from "../app-config/app-config.service";
import { EmptyStateComponent } from "../empty-state/empty-state.component";

/**
 * Shown when the API cannot be reached: a friendly message and a Retry button that reloads the configuration and goes
 * back to the page the user wanted (whose guards ask the API again).
 */
@Component({
    selector: "buddy-api-unavailable-page",
    imports: [EmptyStateComponent, HlmButton, NgIcon, TranslocoPipe],
    templateUrl: "./api-unavailable-page.component.html",
    providers: [provideIcons({ lucideRefreshCw })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-h-dvh items-center justify-center px-4" }
})
export class ApiUnavailablePageComponent {
    private readonly appConfig = inject(AppConfigService);
    private readonly router = inject(Router);

    /** Where to go back to (query parameter, bound by `withComponentInputBinding`). */
    public readonly returnUrl = input<string>();

    protected readonly retrying = signal(false);

    protected async retry(): Promise<void> {
        this.retrying.set(true);
        await this.appConfig.load();
        const returnUrl = this.returnUrl();
        await this.router.navigateByUrl(returnUrl?.startsWith("/") === true ? returnUrl : "/");
        this.retrying.set(false);
    }
}
