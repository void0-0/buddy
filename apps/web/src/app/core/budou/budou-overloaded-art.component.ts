import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Budou, overloaded state. The drawing is `public/budou/overloaded.svg`, inlined so its colors follow the theme variables. */
@Component({
    selector: "buddy-budou-overloaded-art",
    templateUrl: "../../../../public/budou/overloaded.svg",
    styleUrl: "./budou-art.css",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "budou-overloaded" }
})
export class BudouOverloadedArtComponent {}
