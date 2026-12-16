import { ChangeDetectionStrategy, Component, inject } from "@angular/core";

import { BANNER_TONES } from "../../core/banners/banner";
import { BannerOutletComponent } from "../../core/banners/banner-outlet.component";
import { BannerService } from "../../core/banners/banner.service";

/**
 * A static preview of the global banners, one per tone and one with Budou, rendered by the real banner outlet over its
 * own {@link BannerService}, so they stay in the page instead of going under the header.
 */
@Component({
    selector: "buddy-design-banner-preview",
    imports: [BannerOutletComponent],
    template: "<buddy-banner-outlet />",
    providers: [BannerService],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: "block [&>buddy-banner-outlet>div]:max-w-none [&>buddy-banner-outlet>div]:px-0 [&>buddy-banner-outlet>div]:pt-0"
    }
})
export class DesignBannerPreviewComponent {
    constructor() {
        const banners = inject(BannerService);
        for (const tone of BANNER_TONES) {
            banners.show({ id: `preview-${tone}`, messageKey: `showcase.design.banners.tones.${tone}`, tone });
        }
        banners.show({
            budou: "overloaded",
            id: "preview-budou",
            messageKey: "showcase.design.banners.budou",
            tone: "warning"
        });
    }
}
