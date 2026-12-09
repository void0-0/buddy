import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { applyWhen, form, FormField, submit } from "@angular/forms/signals";
import { Api, createParticipant, deleteParticipant, listParticipants, updateParticipant } from "@buddy/api-client";
import { createParticipantRequestSchema } from "@buddy/contracts";
import type { Participant } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowDown, lucideArrowUp, lucidePlus, lucideTrash2, lucideUser } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmInput } from "@spartan-ng/helm/input";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";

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
import { reorderedSortOrders } from "./reorder-participants";

/**
 * The participants of the current household: rename in place (autosave), add with the quick-add row, reorder with
 * the arrows (the order of the template and the incomes) and delete with a confirmation (their incomes go too).
 * Read-only while the household is archived.
 */
@Component({
    selector: "buddy-participants-page",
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
    templateUrl: "./participants-page.component.html",
    providers: [provideIcons({ lucideArrowDown, lucideArrowUp, lucidePlus, lucideTrash2, lucideUser })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class ParticipantsPageComponent {
    protected readonly readOnly = inject(HouseholdContextService).isReadOnly;
    private readonly api = inject(Api);
    private readonly households = inject(HouseholdContextService);
    private readonly notifier = inject(Notifier);

    protected readonly participants = householdResource(async (api, householdId) =>
        api.invoke(listParticipants, { householdId })
    );
    protected readonly sorted = computed(() =>
        (this.participants.hasValue() ? this.participants.value() : []).toSorted(
            (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
        )
    );
    protected readonly addModel = signal({ name: "" });
    /** The quick-add row is validated once submitted, so an empty row losing the focus shows no error. */
    protected readonly submitted = signal(false);
    protected readonly addForm = form(this.addModel, (path) => {
        applyWhen(path, () => this.submitted(), arkValidator(createParticipantRequestSchema));
    });
    protected readonly adding = signal(false);
    protected readonly addErrorKey = signal<string | null>(null);
    protected readonly renameErrors = signal<Readonly<Record<string, string>>>({});
    protected readonly toDelete = signal<Participant | null>(null);
    protected readonly deleting = signal(false);

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["participant"],
            reload: () => {
                this.participants.reload();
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
            try {
                const participant = await this.api.invoke(createParticipant, {
                    body: { name: this.addModel().name.trim() },
                    householdId
                });
                this.participants.update((participants) => [...(participants ?? []), participant]);
                this.addModel.set({ name: "" });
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
        const participant = this.toDelete();
        if (participant === null) {
            return;
        }
        this.deleting.set(true);
        try {
            await this.api.invoke(deleteParticipant, { householdId: participant.householdId, id: participant.id });
            this.participants.update((participants) =>
                (participants ?? []).filter((candidate) => candidate.id !== participant.id)
            );
            this.notifier.success("participants.deleted", { name: participant.name });
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.deleting.set(false);
            this.toDelete.set(null);
        }
    }

    /**
     * Swaps a participant with its neighbour (`-1` up, `1` down), optimistically. When two participants share a sort
     * order, every participant is renumbered with distinct orders, so the order is stable afterwards. A failure reloads
     * the participants, since some of the changes may have been saved.
     */
    public async move(participant: Participant, offset: -1 | 1): Promise<void> {
        const changes = reorderedSortOrders(this.sorted(), participant.id, offset);
        if (changes.size === 0) {
            return;
        }
        this.participants.update((participants) =>
            (participants ?? []).map((candidate) => {
                const sortOrder = changes.get(candidate.id);
                return sortOrder === undefined ? candidate : { ...candidate, sortOrder };
            })
        );
        try {
            await Promise.all(
                [...changes].map(async ([id, sortOrder]) =>
                    this.api.invoke(updateParticipant, {
                        body: { sortOrder },
                        householdId: participant.householdId,
                        id
                    })
                )
            );
        } catch (error) {
            this.participants.reload();
            this.notifier.error(error);
        }
    }

    public async rename(participant: Participant, name: string | null): Promise<void> {
        if (name === null) {
            return;
        }
        this.setRenameError(participant.id, null);
        this.participants.update((participants) =>
            (participants ?? []).map((candidate) =>
                candidate.id === participant.id ? { ...candidate, name } : candidate
            )
        );
        try {
            await this.api.invoke(updateParticipant, {
                body: { name },
                householdId: participant.householdId,
                id: participant.id
            });
        } catch (error) {
            this.participants.update((participants) => revertChange(participants, participant, { name }));
            this.setRenameError(participant.id, apiErrorMessageKey(toApiError(error)));
        }
    }

    private setRenameError(id: string, key: string | null): void {
        this.renameErrors.update((errors) => {
            const { [id]: _removed, ...others } = errors;
            return key === null ? others : { ...others, [id]: key };
        });
    }
}
