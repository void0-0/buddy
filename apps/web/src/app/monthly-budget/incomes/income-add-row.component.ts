import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from "@angular/core";
import { applyWhen, form, FormField, submit } from "@angular/forms/signals";
import { Api, createIncome } from "@buddy/api-client";
import { isConforming } from "@buddy/budget-core";
import { centsSchema, incomeScheduleSchema, nameSchema } from "@buddy/contracts";
import type { AmountRounding, Income, IncomeSchedule, Participant } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucidePlus } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmInput } from "@spartan-ng/helm/input";
import { type } from "arktype";

import { AmountInputComponent } from "../../core/amount-input/amount-input.component";
import { apiErrorMessageKey, toApiError } from "../../core/errors/api-error";
import { arkValidator } from "../../core/forms/ark-validator";
import { FieldErrorsComponent } from "../../core/forms/field-errors.component";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { ScheduleEditorComponent } from "../shared/schedule-editor.component";

/** The schedule a new income starts with: the 1st of the month. */
const NEW_INCOME_SCHEDULE: IncomeSchedule = { kind: "first" };

/**
 * A new income being typed. The amount is empty (`null`) until typed; the row is validated once submitted, when an
 * empty amount is refused ("required").
 */
const incomeDraftSchema = type({
    amountCents: centsSchema.or("null").narrow((amount, ctx) => amount !== null || ctx.mustBe("an amount")),
    name: nameSchema,
    schedule: incomeScheduleSchema
});

type IncomeDraft = typeof incomeDraftSchema.infer;

/**
 * The quick-add row under a participant's incomes: a name, the amount of one paycheck and the schedule, which starts on
 * the 1st. Enter chains the fields and adds the income.
 */
@Component({
    selector: "buddy-income-add-row",
    imports: [
        AmountInputComponent,
        FieldErrorsComponent,
        FormField,
        HlmButton,
        HlmInput,
        NgIcon,
        ScheduleEditorComponent,
        TranslocoPipe
    ],
    templateUrl: "./income-add-row.component.html",
    providers: [provideIcons({ lucidePlus })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "block" }
})
export class IncomeAddRowComponent {
    private readonly api = inject(Api);
    private readonly settings = inject(MonthlyBudgetSettings);

    public readonly participant = input.required<Participant>();
    public readonly rounding = input<AmountRounding>("exact");
    public readonly created = output<Income>();

    protected readonly model = signal<IncomeDraft>({ amountCents: null, name: "", schedule: NEW_INCOME_SCHEDULE });
    /** The quick-add row is validated once submitted, so an empty row losing the focus shows no error. */
    protected readonly submitted = signal(false);
    protected readonly draftForm = form(this.model, (path) => {
        applyWhen(path, () => this.submitted(), arkValidator(incomeDraftSchema));
    });
    protected readonly saving = signal(false);
    protected readonly errorKey = signal<string | null>(null);
    protected readonly suggestedCents = signal<number | null>(null);
    protected readonly idPrefix = computed(() => `new-income-${this.participant().id}`);

    public async add(event: Event): Promise<void> {
        event.preventDefault();
        this.errorKey.set(null);
        this.submitted.set(true);
        await submit(this.draftForm, async () => {
            const { amountCents, name, schedule } = this.model();
            if (amountCents === null || !isConforming(amountCents, this.rounding())) {
                return;
            }
            this.saving.set(true);
            try {
                const income = await this.api.invoke(createIncome, {
                    body: { amountCents, name: name.trim(), participantId: this.participant().id, schedule },
                    householdId: this.participant().householdId
                });
                this.created.emit(income);
                this.suggestedCents.set(null);
                this.model.set({ amountCents: null, name: "", schedule: NEW_INCOME_SCHEDULE });
                this.draftForm().reset();
                this.submitted.set(false);
            } catch (error) {
                const apiError = toApiError(error);
                if (apiError.kind === "amountNotRounded") {
                    this.suggestedCents.set(apiError.body.suggestedCents);
                    this.settings.reload();
                } else {
                    this.errorKey.set(apiErrorMessageKey(apiError));
                }
            } finally {
                this.saving.set(false);
            }
        });
    }

    protected changeSchedule(schedule: IncomeSchedule): void {
        this.model.update((draft) => ({ ...draft, schedule }));
    }
}
