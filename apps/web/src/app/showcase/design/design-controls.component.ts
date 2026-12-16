import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideCircleAlert, lucideInfo, lucideLoaderCircle, lucidePlus, lucideTrash2 } from "@ng-icons/lucide";
import { HlmAlertImports } from "@spartan-ng/helm/alert";
import { HlmBadgeImports } from "@spartan-ng/helm/badge";
import { HlmButton } from "@spartan-ng/helm/button";
import type { ButtonVariants } from "@spartan-ng/helm/button";
import { HlmCheckboxImports } from "@spartan-ng/helm/checkbox";
import { HlmSwitchImports } from "@spartan-ng/helm/switch";
import { HlmTabsImports } from "@spartan-ng/helm/tabs";

import { DesignSectionComponent } from "./design-section.component";

type ButtonSize = NonNullable<ButtonVariants["size"]>;
type ButtonVariant = NonNullable<ButtonVariants["variant"]>;

/** The states a button is shown in; hover, focus and pressed stay live. */
const BUTTON_STATES = ["normal", "disabled", "busy"] as const;

/** The two options of the segmented control sample. */
const SEGMENTS = ["fixed", "variable"] as const;

/** Buttons (every variant, state and size), switches, checkboxes, the segmented control, badges and alerts. */
@Component({
    selector: "buddy-design-controls",
    imports: [
        DesignSectionComponent,
        HlmAlertImports,
        HlmBadgeImports,
        HlmButton,
        HlmCheckboxImports,
        HlmSwitchImports,
        HlmTabsImports,
        NgIcon,
        TranslocoPipe
    ],
    templateUrl: "./design-controls.component.html",
    providers: [provideIcons({ lucideCircleAlert, lucideInfo, lucideLoaderCircle, lucidePlus, lucideTrash2 })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class DesignControlsComponent {
    protected readonly variants: readonly ButtonVariant[] = [
        "default",
        "outline",
        "secondary",
        "ghost",
        "destructive",
        "link"
    ];
    protected readonly states = BUTTON_STATES;
    protected readonly textSizes: readonly ButtonSize[] = ["xs", "sm", "default", "lg"];
    protected readonly iconSizes: readonly ButtonSize[] = ["icon-xs", "icon-sm", "icon", "icon-lg"];
    protected readonly badgeVariants = ["default", "secondary", "destructive", "outline", "ghost", "link"] as const;
    protected readonly segments = SEGMENTS;
    protected readonly segment = signal<string>(SEGMENTS[0]);
}
