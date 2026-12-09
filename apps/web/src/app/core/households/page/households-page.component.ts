import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { applyWhen, form, FormField, submit } from "@angular/forms/signals";
import { Router } from "@angular/router";
import { Api, archiveHousehold, updateHousehold } from "@buddy/api-client";
import { createHouseholdRequestSchema } from "@buddy/contracts";
import type { Household } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import {
    lucideArchive,
    lucideArchiveRestore,
    lucideEye,
    lucideHouse,
    lucidePlus,
    lucideTrash2
} from "@ng-icons/lucide";
import { HlmBadge } from "@spartan-ng/helm/badge";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmInput } from "@spartan-ng/helm/input";

import { ConfirmDialogComponent } from "../../dialogs/confirm-dialog.component";
import { apiErrorMessageKey, toApiError } from "../../errors/api-error";
import { arkValidator } from "../../forms/ark-validator";
import { FieldErrorsComponent } from "../../forms/field-errors.component";
import { FloatingFieldComponent } from "../../forms/floating-field/floating-field.component";
import { InlineTextInputComponent } from "../../inline-edit/inline-text-input.component";
import { Notifier } from "../../notifications/notifier.service";
import { HouseholdContextService } from "../household-context.service";

/**
 * The households of the instance: rename in place, create, make one current, archive (it leaves the main selector and
 * becomes read-only) and delete with a confirmation. The archived households have their own section, where one can
 * be opened read-only, unarchived or deleted. At least one household stays active (`LAST_ACTIVE_HOUSEHOLD`).
 */
@Component({
    selector: "buddy-households-page",
    imports: [
        ConfirmDialogComponent,
        FieldErrorsComponent,
        FloatingFieldComponent,
        FormField,
        HlmBadge,
        HlmButton,
        HlmCardImports,
        HlmInput,
        InlineTextInputComponent,
        NgIcon,
        TranslocoPipe
    ],
    templateUrl: "./households-page.component.html",
    providers: [
        provideIcons({ lucideArchive, lucideArchiveRestore, lucideEye, lucideHouse, lucidePlus, lucideTrash2 })
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-8" }
})
export class HouseholdsPageComponent {
    protected readonly households = inject(HouseholdContextService);
    private readonly api = inject(Api);
    private readonly notifier = inject(Notifier);
    private readonly router = inject(Router);

    /** At least one household stays active: the last one can be neither archived nor deleted. */
    protected readonly lastActive = computed(() => this.households.activeHouseholds().length <= 1);
    protected readonly createModel = signal({ name: "" });
    /** The quick-add row is validated once submitted, so an empty row losing the focus shows no error. */
    protected readonly submitted = signal(false);
    protected readonly createForm = form(this.createModel, (path) => {
        applyWhen(path, () => this.submitted(), arkValidator(createHouseholdRequestSchema));
    });
    protected readonly creating = signal(false);
    protected readonly toDelete = signal<Household | null>(null);
    protected readonly deleting = signal(false);
    protected readonly renameErrors = signal<Readonly<Record<string, string>>>({});

    public async archive(household: Household): Promise<void> {
        try {
            await this.api.invoke(archiveHousehold, { id: household.id });
            await this.households.load();
            this.notifier.success("households.archived", { name: household.name });
        } catch (error) {
            this.notifier.error(error);
        }
    }

    public async confirmDelete(): Promise<void> {
        const household = this.toDelete();
        if (household === null) {
            return;
        }
        this.deleting.set(true);
        try {
            await this.households.delete(household.id);
            this.notifier.success("households.deleted", { name: household.name });
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.deleting.set(false);
            this.toDelete.set(null);
        }
    }

    public async create(event: Event): Promise<void> {
        event.preventDefault();
        this.submitted.set(true);
        await submit(this.createForm, async () => {
            this.creating.set(true);
            try {
                const household = await this.households.create(this.createModel().name.trim());
                this.createModel.set({ name: "" });
                this.createForm().reset();
                this.submitted.set(false);
                this.notifier.success("households.created", { name: household.name });
            } catch (error) {
                this.notifier.error(error);
            } finally {
                this.creating.set(false);
            }
        });
    }

    /** Makes a household current; an archived one opens read-only. */
    public async open(household: Household): Promise<void> {
        this.households.select(household.id);
        await this.router.navigateByUrl("/");
    }

    public async rename(household: Household, name: string | null): Promise<void> {
        if (name === null) {
            return;
        }
        this.setRenameError(household.id, null);
        try {
            await this.api.invoke(updateHousehold, { body: { name }, id: household.id });
            await this.households.load();
        } catch (error) {
            this.setRenameError(household.id, apiErrorMessageKey(toApiError(error)));
        }
    }

    public async unarchive(household: Household): Promise<void> {
        try {
            await this.households.unarchive(household.id);
            this.notifier.success("households.unarchived", { name: household.name });
        } catch (error) {
            this.notifier.error(error);
        }
    }

    private setRenameError(id: string, key: string | null): void {
        this.renameErrors.update((errors) => {
            const { [id]: _removed, ...others } = errors;
            return key === null ? others : { ...others, [id]: key };
        });
    }
}
