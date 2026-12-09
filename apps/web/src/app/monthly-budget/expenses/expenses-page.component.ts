import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { listAccounts } from "@buddy/api-client";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideLandmark } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";

import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { householdResource } from "../../core/households/household-resource";
import { RealtimeService } from "../../core/realtime/realtime.service";
import { ExpenseListComponent } from "./expense-list.component";

/**
 * The expenses of the monthly budget: the fixed ones (always due on a day) and the variable ones (optionally due),
 * each in its own section. Expenses pay into an account, so the page first asks for one when there is none.
 */
@Component({
    selector: "buddy-expenses-page",
    imports: [EmptyStateComponent, ExpenseListComponent, HlmButton, HlmCardImports, NgIcon, RouterLink, TranslocoPipe],
    templateUrl: "./expenses-page.component.html",
    providers: [provideIcons({ lucideLandmark })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class ExpensesPageComponent {
    protected readonly readOnly = inject(HouseholdContextService).isReadOnly;

    protected readonly accounts = householdResource(async (api, householdId) =>
        api.invoke(listAccounts, { householdId })
    );
    protected readonly accountList = computed(() => (this.accounts.hasValue() ? this.accounts.value() : []));

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["account"],
            reload: () => {
                this.accounts.reload();
            }
        });
    }
}
