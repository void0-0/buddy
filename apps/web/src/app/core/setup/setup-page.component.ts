import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { form, FormField, submit } from "@angular/forms/signals";
import { RouterLink } from "@angular/router";
import { createHouseholdRequestSchema } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowRight, lucideUsers } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmInput } from "@spartan-ng/helm/input";

import { BudouComponent } from "../budou/budou.component";
import { apiErrorMessageKey, toApiError } from "../errors/api-error";
import { arkValidator } from "../forms/ark-validator";
import { FieldErrorsComponent } from "../forms/field-errors.component";
import { FloatingFieldComponent } from "../forms/floating-field/floating-field.component";
import { HouseholdContextService } from "../households/household-context.service";
import { LanguageMenuComponent } from "../layout/language-menu.component";
import { ThemeModeMenuComponent } from "../layout/theme-mode-menu.component";
import { SetupStatusService } from "./setup-status.service";

/**
 * First run: names the first household, then points to the next step (adding participants). Every other page
 * redirects here until a household exists.
 */
@Component({
    selector: "buddy-setup-page",
    imports: [
        BudouComponent,
        FieldErrorsComponent,
        FloatingFieldComponent,
        FormField,
        HlmButton,
        HlmCardImports,
        HlmInput,
        LanguageMenuComponent,
        NgIcon,
        RouterLink,
        ThemeModeMenuComponent,
        TranslocoPipe
    ],
    templateUrl: "./setup-page.component.html",
    providers: [provideIcons({ lucideArrowRight, lucideUsers })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-h-dvh flex-col" }
})
export class SetupPageComponent {
    private readonly households = inject(HouseholdContextService);
    private readonly setupStatus = inject(SetupStatusService);

    protected readonly model = signal({ name: "" });
    protected readonly setupForm = form(this.model, arkValidator(createHouseholdRequestSchema));
    protected readonly createdName = signal<string | null>(null);
    protected readonly errorKey = signal<string | null>(null);
    protected readonly saving = signal(false);

    protected async create(event: Event): Promise<void> {
        event.preventDefault();
        this.errorKey.set(null);
        await submit(this.setupForm, async () => {
            this.saving.set(true);
            try {
                const household = await this.households.create(this.model().name.trim());
                this.setupStatus.markDone();
                this.createdName.set(household.name);
            } catch (error) {
                this.errorKey.set(apiErrorMessageKey(toApiError(error)));
            } finally {
                this.saving.set(false);
            }
        });
    }
}
