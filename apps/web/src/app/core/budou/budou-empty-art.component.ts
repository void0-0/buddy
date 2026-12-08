import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Budou, empty state. The drawing is `public/budou/empty.svg`, inlined so its colors follow the theme variables. */
@Component({
    selector: "buddy-budou-empty-art",
    templateUrl: "../../../../public/budou/empty.svg",
    styleUrl: "./budou-art.css",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "budou-empty" }
})
export class BudouEmptyArtComponent {}
