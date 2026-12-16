import { HttpErrorResponse } from "@angular/common/http";
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import type { DomainErrorResponse } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideEllipsis, lucideInfo, lucidePencil, lucideTrash2 } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDialogImports } from "@spartan-ng/helm/dialog";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";
import { HlmPopoverImports } from "@spartan-ng/helm/popover";
import { HlmSheetImports } from "@spartan-ng/helm/sheet";
import { HlmTooltipImports } from "@spartan-ng/helm/tooltip";

import { BANNER_TONES } from "../../core/banners/banner";
import type { BannerTone } from "../../core/banners/banner";
import { BannerService } from "../../core/banners/banner.service";
import { ConfirmDialogComponent } from "../../core/dialogs/confirm-dialog.component";
import { Notifier } from "../../core/notifications/notifier.service";
import { DesignBannerPreviewComponent } from "./design-banner-preview.component";
import { DesignSectionComponent } from "./design-section.component";

/** Every banner this page shows under the header has an id with this prefix, so it can remove them all. */
export const DESIGN_BANNER_PREFIX = "design-";

/** The variants of the confirmation dialog. */
const CONFIRM_VARIANTS = ["default", "destructive", "informational", "busy"] as const;

type ConfirmVariant = (typeof CONFIRM_VARIANTS)[number];

/** A domain error body as the API answers it, so the error toast shows a real message. */
const SAMPLE_DOMAIN_ERROR: DomainErrorResponse = {
    code: "NAME_ALREADY_USED",
    message: "A participant with this name already exists in this household."
};

/** HTTP status of a domain conflict. */
const CONFLICT_STATUS = 409;

/**
 * Toasts, global banners, dialogs and overlays: a static preview, and buttons that trigger the real thing (the toasts
 * through {@link Notifier}, the banners through {@link BannerService}, removed when the page goes away).
 */
@Component({
    selector: "buddy-design-feedback",
    imports: [
        ConfirmDialogComponent,
        DesignBannerPreviewComponent,
        DesignSectionComponent,
        HlmButton,
        HlmDialogImports,
        HlmDropdownMenuImports,
        HlmPopoverImports,
        HlmSheetImports,
        HlmTooltipImports,
        NgIcon,
        TranslocoPipe
    ],
    templateUrl: "./design-feedback.component.html",
    providers: [provideIcons({ lucideEllipsis, lucideInfo, lucidePencil, lucideTrash2 })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class DesignFeedbackComponent {
    private readonly banners = inject(BannerService);
    private readonly notifier = inject(Notifier);

    protected readonly tones = BANNER_TONES;
    protected readonly confirmVariants = CONFIRM_VARIANTS;
    /** The confirmation dialog shown, if any. */
    protected readonly confirming = signal<ConfirmVariant | null>(null);
    /** How many of this page's banners are shown under the header. */
    protected readonly shownBanners = computed(
        () => this.banners.banners().filter((banner) => banner.id.startsWith(DESIGN_BANNER_PREFIX)).length
    );

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.removeBanners();
        });
    }

    protected toastSuccess(): void {
        this.notifier.success("showcase.design.toasts.successMessage");
    }

    protected toastInfo(): void {
        this.notifier.info("showcase.design.toasts.infoMessage");
    }

    protected toastWarning(): void {
        this.notifier.warning("showcase.design.toasts.warningMessage");
    }

    protected toastError(): void {
        this.notifier.errorKey("errors.network");
    }

    protected toastApiError(): void {
        this.notifier.error(
            new HttpErrorResponse({ error: SAMPLE_DOMAIN_ERROR, status: CONFLICT_STATUS, statusText: "Conflict" })
        );
    }

    protected showBanner(tone: BannerTone): void {
        this.banners.show({
            id: `${DESIGN_BANNER_PREFIX}${tone}`,
            messageKey: `showcase.design.banners.tones.${tone}`,
            tone
        });
    }

    protected showActionsBanner(): void {
        const id = `${DESIGN_BANNER_PREFIX}actions`;
        this.banners.show({
            actions: [
                { labelKey: "showcase.design.banners.link", link: "/design" },
                {
                    labelKey: "showcase.design.banners.dismiss",
                    run: () => {
                        this.banners.remove(id);
                    }
                }
            ],
            id,
            messageKey: "showcase.design.banners.actions",
            tone: "info"
        });
    }

    protected showBudouBanner(): void {
        this.banners.show({
            budou: "overloaded",
            id: `${DESIGN_BANNER_PREFIX}budou`,
            messageKey: "showcase.design.banners.budou",
            tone: "warning"
        });
    }

    protected removeBanners(): void {
        for (const banner of this.banners.banners()) {
            if (banner.id.startsWith(DESIGN_BANNER_PREFIX)) {
                this.banners.remove(banner.id);
            }
        }
    }
}
