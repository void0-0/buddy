import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideCircleAlert, lucideCircleCheck, lucideInfo, lucideTriangleAlert } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";

import { BudouComponent } from "../budou/budou.component";
import type { BannerAction, BannerTone } from "./banner";
import { BannerService } from "./banner.service";

/** Renders the global banners of {@link BannerService}, above the page. */
@Component({
    selector: "buddy-banner-outlet",
    imports: [BudouComponent, HlmButton, NgIcon, RouterLink, TranslocoPipe],
    templateUrl: "./banner-outlet.component.html",
    providers: [provideIcons({ lucideCircleAlert, lucideCircleCheck, lucideInfo, lucideTriangleAlert })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class BannerOutletComponent {
    protected readonly banners = inject(BannerService).banners;

    /** The banner surface: a tint of its status color, with regular foreground text on it. */
    protected readonly toneClasses: Readonly<Record<BannerTone, string>> = {
        destructive: "border-destructive/40 bg-destructive/10",
        info: "border-info/60 bg-info/15",
        success: "border-success/60 bg-success/15",
        warning: "border-warning/60 bg-warning/15"
    };

    /** The icon chip: status colors only as backgrounds, with their own foreground. */
    protected readonly iconClasses: Readonly<Record<BannerTone, string>> = {
        destructive: "bg-destructive text-destructive-foreground",
        info: "bg-info text-info-foreground",
        success: "bg-success text-success-foreground",
        warning: "bg-warning text-warning-foreground"
    };

    protected linkOf(action: BannerAction): string | null {
        return "link" in action ? action.link : null;
    }

    protected queryParamsOf(action: BannerAction): Readonly<Record<string, string>> | null {
        return "link" in action ? (action.queryParams ?? null) : null;
    }

    protected run(action: BannerAction): void {
        if ("run" in action) {
            void action.run();
        }
    }
}
