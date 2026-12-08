import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronsUpDown, lucideHouse, lucideLandmark, lucideSettings2, lucideUsers } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";

import { HouseholdContextService } from "../households/household-context.service";

/**
 * Header menu of the current household: switches between the active households and leads to the household pages
 * (participants, accounts, households management with the archived ones).
 */
@Component({
    selector: "buddy-household-selector",
    imports: [HlmButton, HlmDropdownMenuImports, NgIcon, RouterLink, TranslocoPipe],
    templateUrl: "./household-selector.component.html",
    providers: [provideIcons({ lucideChevronsUpDown, lucideHouse, lucideLandmark, lucideSettings2, lucideUsers })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class HouseholdSelectorComponent {
    protected readonly households = inject(HouseholdContextService);
}
