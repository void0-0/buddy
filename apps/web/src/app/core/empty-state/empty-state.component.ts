import { ChangeDetectionStrategy, Component, input } from "@angular/core";

import { BudouComponent } from "../budou/budou.component";
import type { BudouState } from "../budou/budou.component";

/**
 * An empty state: Budou, a short title, an optional description, and the actions projected inside (usually one
 * primary button). Texts are given already translated.
 */
@Component({
    selector: "buddy-empty-state",
    imports: [BudouComponent],
    templateUrl: "./empty-state.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col items-center gap-4 px-4 py-12 text-center" }
})
export class EmptyStateComponent {
    public readonly budou = input<BudouState>("empty");
    public readonly description = input<string>();
    public readonly title = input.required<string>();
}
