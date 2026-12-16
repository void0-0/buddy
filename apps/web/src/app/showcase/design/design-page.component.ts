import { ChangeDetectionStrategy, Component } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";

import { DesignContentComponent } from "./design-content.component";
import { DesignControlsComponent } from "./design-controls.component";
import { DesignFeedbackComponent } from "./design-feedback.component";
import { DesignFieldsComponent } from "./design-fields.component";
import { DesignFoundationsComponent } from "./design-foundations.component";

/**
 * The design system page (`/design`, reachable only by its URL): every UI component of the app in its states, built
 * from the real components and theme tokens, so the look of the app can be checked at a glance in both color modes.
 */
@Component({
    selector: "buddy-design-page",
    imports: [
        DesignContentComponent,
        DesignControlsComponent,
        DesignFeedbackComponent,
        DesignFieldsComponent,
        DesignFoundationsComponent,
        TranslocoPipe
    ],
    templateUrl: "./design-page.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-12 pb-16" }
})
export class DesignPageComponent {}
