import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api, deleteIncome, listIncomes, listParticipants, updateIncome } from "@buddy/api-client";
import { isConforming } from "@buddy/budget-core";
import type { Income, UpdateIncomeRequest } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideTrash2, lucideUsers } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";

import { AmountInputComponent } from "../../core/amount-input/amount-input.component";
import { ConfirmDialogComponent } from "../../core/dialogs/confirm-dialog.component";
import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { apiErrorMessageKey, toApiError } from "../../core/errors/api-error";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { householdResource } from "../../core/households/household-resource";
import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { InlineTextInputComponent } from "../../core/inline-edit/inline-text-input.component";
import { Notifier } from "../../core/notifications/notifier.service";
import { revertChange } from "../../core/optimistic/revert-change";
import { RealtimeService } from "../../core/realtime/realtime.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { RowMessages } from "../shared/row-errors";
import { ScheduleEditorComponent } from "../shared/schedule-editor.component";
import { IncomeAddRowComponent } from "./income-add-row.component";
import { groupIncomesByParticipant } from "./incomes";

/**
 * The incomes, grouped by participant with what each one brings in a normal month: name, paycheck amount and
 * schedule edited in place (autosave), a quick-add row per participant, delete with a confirmation. An amount that
 * does not follow the rounding is not saved: the amount input proposes the rounded-down amount. Read-only while the
 * household is archived.
 */
@Component({
    selector: "buddy-incomes-page",
    imports: [
        AmountInputComponent,
        BuddyAmountPipe,
        ConfirmDialogComponent,
        EmptyStateComponent,
        HlmButton,
        HlmCardImports,
        HlmSkeleton,
        IncomeAddRowComponent,
        InlineTextInputComponent,
        NgIcon,
        RouterLink,
        ScheduleEditorComponent,
        TranslocoPipe
    ],
    templateUrl: "./incomes-page.component.html",
    providers: [provideIcons({ lucideTrash2, lucideUsers })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-6" }
})
export class IncomesPageComponent {
    protected readonly readOnly = inject(HouseholdContextService).isReadOnly;
    protected readonly rounding = inject(MonthlyBudgetSettings).rounding;
    private readonly api = inject(Api);
    private readonly notifier = inject(Notifier);
    private readonly settings = inject(MonthlyBudgetSettings);

    protected readonly participants = householdResource(async (api, householdId) =>
        api.invoke(listParticipants, { householdId })
    );
    protected readonly incomes = householdResource(async (api, householdId) =>
        api.invoke(listIncomes, { householdId })
    );
    protected readonly loaded = computed(() => this.participants.hasValue() && this.incomes.hasValue());
    protected readonly groups = computed(() =>
        this.loaded() ? groupIncomesByParticipant(this.participants.value() ?? [], this.incomes.value() ?? []) : []
    );
    protected readonly householdMonthlyCents = computed(() =>
        this.groups().reduce((total, group) => total + group.monthlyCents, 0)
    );
    protected readonly errors = new RowMessages<string>();
    protected readonly suggestions = new RowMessages<number>();
    protected readonly toDelete = signal<Income | null>(null);
    protected readonly deleting = signal(false);

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["income", "participant"],
            reload: () => {
                this.participants.reload();
                this.incomes.reload();
            }
        });
    }

    public async confirmDelete(): Promise<void> {
        const income = this.toDelete();
        if (income === null) {
            return;
        }
        this.deleting.set(true);
        try {
            await this.api.invoke(deleteIncome, { householdId: income.householdId, id: income.id });
            this.incomes.update((incomes) => (incomes ?? []).filter((candidate) => candidate.id !== income.id));
            this.notifier.success("incomes.deleted", { name: income.name });
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.deleting.set(false);
            this.toDelete.set(null);
        }
    }

    /** Saves a change of an income, optimistically; an amount must follow the rounding first. */
    public async save(income: Income, change: UpdateIncomeRequest): Promise<void> {
        if (change.amountCents !== undefined && !isConforming(change.amountCents, this.rounding())) {
            return;
        }
        this.errors.clear(income.id);
        this.suggestions.clear(income.id);
        this.incomes.update((incomes) =>
            (incomes ?? []).map((candidate) => (candidate.id === income.id ? { ...candidate, ...change } : candidate))
        );
        try {
            await this.api.invoke(updateIncome, { body: change, householdId: income.householdId, id: income.id });
        } catch (error) {
            this.incomes.update((incomes) => revertChange(incomes, income, change));
            const apiError = toApiError(error);
            if (apiError.kind === "amountNotRounded") {
                this.suggestions.set(income.id, apiError.body.suggestedCents);
                this.settings.reload();
            } else {
                this.errors.set(income.id, apiErrorMessageKey(apiError));
            }
        }
    }

    protected added(income: Income): void {
        this.incomes.update((incomes) => [...(incomes ?? []), income]);
    }

    protected async rename(income: Income, name: string | null): Promise<void> {
        if (name !== null) {
            await this.save(income, { name });
        }
    }
}
