import { ChangeDetectionStrategy, Component } from "@angular/core";

/**
 * Budou playing with a ball of yarn (`public/budou/play.svg`), the scene of the hidden `/mascot` page. Inlined so its
 * colors follow the theme variables; its animations stop under `prefers-reduced-motion` and inside `.budou-paused`.
 */
@Component({
    selector: "buddy-budou-play-art",
    templateUrl: "../../../../public/budou/play.svg",
    styleUrl: "./budou-play-art.css",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "budou-play" }
})
export class BudouPlayArtComponent {}
