import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideChevronsUpDown, lucideHouse } from "@ng-icons/lucide";
import { isDefined } from "@recursyve/nice-ts-utils";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDropdownMenuImports } from "@spartan-ng/helm/dropdown-menu";
import { HlmTooltipImports } from "@spartan-ng/helm/tooltip";

import { HouseholdContextService } from "../households/household-context.service";

/**
 * Side navigation menu of the current household: switches between the active households. Full width with the
 * household name, or, `compact` (collapsed navigation), a round badge with the household's initial.
 */
@Component({
    selector: "buddy-household-selector",
    imports: [HlmButton, HlmDropdownMenuImports, HlmTooltipImports, NgIcon, TranslocoPipe],
    templateUrl: "./household-selector.component.html",
    providers: [provideIcons({ lucideChevronsUpDown, lucideHouse })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class HouseholdSelectorComponent {
    protected readonly households = inject(HouseholdContextService);

    /** Shows a round badge with the household's initial instead of its name. */
    public readonly compact = input(false, { transform: booleanAttribute });

    /** The first letter of the current household's name, shown by the compact badge. */
    protected readonly initial = computed(() => {
        const codePoint = this.households.current()?.name.trim().codePointAt(0);
        return isDefined(codePoint) ? String.fromCodePoint(codePoint).toLocaleUpperCase() : undefined;
    });
}
