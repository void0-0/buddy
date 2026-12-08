import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";

import { EmptyStateComponent } from "../empty-state/empty-state.component";

/** A page whose content comes in a later version: its title and a friendly "coming soon". Routed with `titleKey`. */
@Component({
    selector: "buddy-placeholder-page",
    imports: [EmptyStateComponent, TranslocoPipe],
    templateUrl: "./placeholder-page.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaceholderPageComponent {
    /**
     * Hides the title visually (it stays the page heading for assistive technologies), when a visible label already
     * names the page, such as the active tab of a module (route data).
     */
    public readonly hideTitle = input(false);

    /** Transloco key of the page title (route data, bound by `withComponentInputBinding`). */
    public readonly titleKey = input.required<string>();
}
