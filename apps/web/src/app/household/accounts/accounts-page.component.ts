import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { applyWhen, form, FormField, submit } from "@angular/forms/signals";
import { Api, createAccount, deleteAccount, listAccounts, updateAccount } from "@buddy/api-client";
import { ACCOUNT_NOTE_MAX_LENGTH, nameSchema } from "@buddy/contracts";
import type { Account, AccountUsage } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideLandmark, lucidePlus, lucideTrash2 } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmInput } from "@spartan-ng/helm/input";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";
import { type } from "arktype";

import { ConfirmDialogComponent } from "../../core/dialogs/confirm-dialog.component";
import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { apiErrorMessageKey, toApiError } from "../../core/errors/api-error";
import { arkValidator } from "../../core/forms/ark-validator";
import { FieldErrorsComponent } from "../../core/forms/field-errors.component";
import { FloatingFieldComponent } from "../../core/forms/floating-field/floating-field.component";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { householdResource } from "../../core/households/household-resource";
import { InlineTextInputComponent } from "../../core/inline-edit/inline-text-input.component";
import { Notifier } from "../../core/notifications/notifier.service";
import { revertChange } from "../../core/optimistic/revert-change";
import { RealtimeService } from "../../core/realtime/realtime.service";

/** A non-empty account note (an emptied note is removed instead). */
export const accountNoteSchema = type("string").atMostLength(ACCOUNT_NOTE_MAX_LENGTH);

/** The quick-add row: a name and an optional note. */
const accountDraftSchema = type({ name: nameSchema, note: type("string").atMostLength(ACCOUNT_NOTE_MAX_LENGTH) });

/**
 * The destination accounts of the current household: rename and annotate in place (autosave), add with the quick-add
 * row, delete with a confirmation. An account an expense still pays into cannot be deleted (`ACCOUNT_IN_USE`): the
 * expenses to move first are listed. Read-only while the household is archived.
 */
@Component({
    selector: "buddy-accounts-page",
    imports: [
        ConfirmDialogComponent,
        EmptyStateComponent,
        FieldErrorsComponent,
        FloatingFieldComponent,
        FormField,
        HlmButton,
        HlmCardImports,
        HlmInput,
        HlmSkeleton,
        InlineTextInputComponent,
        NgIcon,
        TranslocoPipe
    ],
    templateUrl: "./accounts-page.component.html",
    providers: [provideIcons({ lucideLandmark, lucidePlus, lucideTrash2 })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class AccountsPageComponent {
    protected readonly readOnly = inject(HouseholdContextService).isReadOnly;
    private readonly api = inject(Api);
    private readonly households = inject(HouseholdContextService);
    private readonly notifier = inject(Notifier);

    protected readonly noteSchema = accountNoteSchema;
    protected readonly accounts = householdResource(async (api, householdId) =>
        api.invoke(listAccounts, { householdId })
    );
    protected readonly sorted = computed(() =>
        (this.accounts.hasValue() ? this.accounts.value() : []).toSorted((a, b) => a.name.localeCompare(b.name))
    );
    protected readonly addModel = signal({ name: "", note: "" });
    /** The quick-add row is validated once submitted, so an empty row losing the focus shows no error. */
    protected readonly submitted = signal(false);
    protected readonly addForm = form(this.addModel, (path) => {
        applyWhen(path, () => this.submitted(), arkValidator(accountDraftSchema));
    });
    protected readonly adding = signal(false);
    protected readonly addErrorKey = signal<string | null>(null);
    protected readonly rowErrors = signal<Readonly<Record<string, string>>>({});
    protected readonly toDelete = signal<Account | null>(null);
    protected readonly deleting = signal(false);
    /** The expenses that keep an account from being deleted, shown after an `ACCOUNT_IN_USE` refusal. */
    protected readonly inUse = signal<{ account: Account; expenses: readonly AccountUsage[] } | null>(null);

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["account"],
            reload: () => {
                this.accounts.reload();
            }
        });
    }

    public async add(event: Event): Promise<void> {
        event.preventDefault();
        const householdId = this.households.current()?.id;
        if (householdId === undefined) {
            return;
        }
        this.addErrorKey.set(null);
        this.submitted.set(true);
        await submit(this.addForm, async () => {
            this.adding.set(true);
            const { name, note } = this.addModel();
            try {
                const account = await this.api.invoke(createAccount, {
                    body: { name: name.trim(), note: note.trim() === "" ? null : note.trim() },
                    householdId
                });
                this.accounts.update((accounts) => [...(accounts ?? []), account]);
                this.addModel.set({ name: "", note: "" });
                this.addForm().reset();
                this.submitted.set(false);
            } catch (error) {
                this.addErrorKey.set(apiErrorMessageKey(toApiError(error)));
            } finally {
                this.adding.set(false);
            }
        });
    }

    public async confirmDelete(): Promise<void> {
        const account = this.toDelete();
        if (account === null) {
            return;
        }
        this.deleting.set(true);
        try {
            await this.api.invoke(deleteAccount, { householdId: account.householdId, id: account.id });
            this.accounts.update((accounts) => (accounts ?? []).filter((candidate) => candidate.id !== account.id));
            this.notifier.success("accounts.deleted", { name: account.name });
        } catch (error) {
            const apiError = toApiError(error);
            if (apiError.kind === "accountInUse") {
                this.inUse.set({ account, expenses: apiError.body.expenses });
            } else {
                this.notifier.error(error);
            }
        } finally {
            this.deleting.set(false);
            this.toDelete.set(null);
        }
    }

    public async save(account: Account, change: { name: string } | { note: string | null }): Promise<void> {
        this.setRowError(account.id, null);
        this.accounts.update((accounts) =>
            (accounts ?? []).map((candidate) => (candidate.id === account.id ? { ...candidate, ...change } : candidate))
        );
        try {
            await this.api.invoke(updateAccount, { body: change, householdId: account.householdId, id: account.id });
        } catch (error) {
            this.accounts.update((accounts) => revertChange(accounts, account, change));
            this.setRowError(account.id, apiErrorMessageKey(toApiError(error)));
        }
    }

    protected async rename(account: Account, name: string | null): Promise<void> {
        if (name !== null) {
            await this.save(account, { name });
        }
    }

    private setRowError(id: string, key: string | null): void {
        this.rowErrors.update((errors) => {
            const { [id]: _removed, ...others } = errors;
            return key === null ? others : { ...others, [id]: key };
        });
    }
}
