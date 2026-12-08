import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Budou, idle state. The drawing is `public/budou/idle.svg`, inlined so its colors follow the theme variables. */
@Component({
    selector: "buddy-budou-idle-art",
    templateUrl: "../../../../public/budou/idle.svg",
    styleUrl: "./budou-art.css",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "budou-idle" }
})
export class BudouIdleArtComponent {}
