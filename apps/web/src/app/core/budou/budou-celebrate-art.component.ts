import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Budou, celebrate state. The drawing is `public/budou/celebrate.svg`, inlined so its colors follow the theme variables. */
@Component({
    selector: "buddy-budou-celebrate-art",
    templateUrl: "../../../../public/budou/celebrate.svg",
    styleUrl: "./budou-art.css",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "budou-celebrate" }
})
export class BudouCelebrateArtComponent {}
