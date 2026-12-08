import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Budou's round face (`public/budou/favicon.svg`), inlined so it follows the theme: the app logo. */
@Component({
    selector: "buddy-budou-mark",
    templateUrl: "../../../../public/budou/favicon.svg",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { "aria-hidden": "true", class: "inline-block shrink-0 [&>svg]:block [&>svg]:size-full" }
})
export class BudouMarkComponent {}
