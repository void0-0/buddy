import { ChangeDetectionStrategy, Component, input } from "@angular/core";

import { BudouCelebrateArtComponent } from "./budou-celebrate-art.component";
import { BudouEmptyArtComponent } from "./budou-empty-art.component";
import { BudouIdleArtComponent } from "./budou-idle-art.component";
import { BudouOverloadedArtComponent } from "./budou-overloaded-art.component";

/** The moods of Budou, the mascot. */
export const BUDOU_STATES = ["idle", "empty", "overloaded", "celebrate"] as const;

export type BudouState = (typeof BUDOU_STATES)[number];

/**
 * Budou, pronounced "Bah-doo": `idle` for a friendly presence, `empty` for empty states, `overloaded` for the invalid
 * template banner and `celebrate` for a fully ticked month. Size it with classes on the host (`class="size-24"`). His
 * light animation stops under `prefers-reduced-motion`. Decorative by default (hidden from assistive technologies);
 * give a `label` when he carries meaning.
 */
@Component({
    selector: "buddy-budou",
    imports: [BudouCelebrateArtComponent, BudouEmptyArtComponent, BudouIdleArtComponent, BudouOverloadedArtComponent],
    templateUrl: "./budou.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        "[attr.aria-hidden]": "label() === undefined ? 'true' : null",
        "[attr.aria-label]": "label()",
        "[attr.data-state]": "state()",
        "[attr.role]": "label() === undefined ? null : 'img'",
        class: "inline-block shrink-0"
    }
})
export class BudouComponent {
    public readonly label = input<string>();
    public readonly state = input<BudouState>("idle");
}
