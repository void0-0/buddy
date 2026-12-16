import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { form, FormField } from "@angular/forms/signals";
import { NAME_MAX_LENGTH, nameSchema } from "@buddy/contracts";
import type { AmountRounding, DayOfMonthRule, IncomeSchedule } from "@buddy/contracts";
import { TranslocoPipe, TranslocoService } from "@jsverse/transloco";
import { HlmInput } from "@spartan-ng/helm/input";
import { HlmTextarea } from "@spartan-ng/helm/textarea";
import { type } from "arktype";

import { AmountInputComponent } from "../../core/amount-input/amount-input.component";
import { arkValidator } from "../../core/forms/ark-validator";
import { FieldErrorsComponent } from "../../core/forms/field-errors.component";
import { FloatingFieldComponent } from "../../core/forms/floating-field/floating-field.component";
import { InlineTextInputComponent } from "../../core/inline-edit/inline-text-input.component";
import { SelectComponent } from "../../core/select/select.component";
import type { SelectOption } from "../../core/select/select.component";
import { DueDaySelectComponent } from "../../monthly-budget/shared/due-day-select.component";
import { ScheduleEditorComponent } from "../../monthly-budget/shared/schedule-editor.component";
import { DesignSectionComponent } from "./design-section.component";

/** The columns of a field matrix: one per state. */
const FIELD_STATES = ["normal", "error", "disabled"] as const;

/** The rows of a field matrix: one per fill state. */
const FILL_STATES = ["empty", "filled"] as const;

/** A cell of a field matrix (`normal-empty`). */
type FieldCell = `${FieldState}-${FillState}`;

type FieldState = (typeof FIELD_STATES)[number];
type FillState = (typeof FILL_STATES)[number];

/** The sample accounts of the select samples. */
const ACCOUNTS = ["joint", "savings", "personal"] as const;

/** The rounding of the amount samples: whole dollars, so typing 12.34 shows the "rounded" note. */
const SAMPLE_ROUNDING: AmountRounding = "dollar";

/** The schedules of the schedule editor samples, one per kind of row. */
const SAMPLE_SCHEDULES: readonly IncomeSchedule[] = [
    { kind: "first" },
    { day: 20, kind: "day" },
    { kind: "nthWeekday", n: 2, weekday: "thursday" },
    { kind: "lastWeekday", weekday: "friday" },
    { anchorDate: "2026-01-09", kind: "biweekly" }
];

/** The error samples: required fields left empty, validated like the quick-add rows once submitted. */
const errorSampleSchema = type({ name: nameSchema, note: nameSchema });

/**
 * Every form field of the app in its states (normal, error, disabled) and fill states (empty, filled), each in its
 * `buddy-floating-field`. Focus, hover and typing stay live.
 */
@Component({
    selector: "buddy-design-fields",
    imports: [
        AmountInputComponent,
        DesignSectionComponent,
        DueDaySelectComponent,
        FieldErrorsComponent,
        FloatingFieldComponent,
        FormField,
        HlmInput,
        HlmTextarea,
        InlineTextInputComponent,
        NgTemplateOutlet,
        ScheduleEditorComponent,
        SelectComponent,
        TranslocoPipe
    ],
    templateUrl: "./design-fields.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class DesignFieldsComponent {
    private readonly transloco = inject(TranslocoService);
    private readonly translations = toSignal(this.transloco.selectTranslation());

    protected readonly fieldStates = FIELD_STATES;
    protected readonly fillStates = FILL_STATES;
    protected readonly rounding = SAMPLE_ROUNDING;
    protected readonly nameMaxLength = NAME_MAX_LENGTH;

    protected readonly errorModel = signal({ name: "", note: "" });
    protected readonly errorForm = form(this.errorModel, arkValidator(errorSampleSchema));

    protected readonly accountOptions = computed((): SelectOption[] => {
        this.translations();
        return ACCOUNTS.map((account) => ({
            label: this.transloco.translate(`showcase.design.fields.accounts.${account}`),
            value: account
        }));
    });

    protected readonly selectValues = signal<Readonly<Record<FieldCell | "plain", string | null>>>({
        "disabled-empty": null,
        "disabled-filled": ACCOUNTS[0],
        "error-empty": null,
        "error-filled": ACCOUNTS[0],
        "normal-empty": null,
        "normal-filled": ACCOUNTS[0],
        plain: ACCOUNTS[0]
    });

    protected readonly dueDays = signal<Readonly<Record<FieldCell | "none", DayOfMonthRule | null>>>({
        "disabled-empty": null,
        "disabled-filled": { day: 1, kind: "day" },
        "error-empty": null,
        "error-filled": { kind: "last" },
        none: null,
        "normal-empty": null,
        "normal-filled": { day: 1, kind: "day" }
    });

    protected readonly schedules = signal<readonly IncomeSchedule[]>(SAMPLE_SCHEDULES);
    protected readonly disabledSchedules = SAMPLE_SCHEDULES;

    constructor() {
        // The error samples show their messages right away, as after a submit.
        this.errorForm.name().markAsTouched();
        this.errorForm.note().markAsTouched();
    }

    protected cell(state: FieldState, fill: FillState): FieldCell {
        return `${state}-${fill}`;
    }

    protected setDueDay(cell: FieldCell | "none", rule: DayOfMonthRule | null): void {
        this.dueDays.update((values) => ({ ...values, [cell]: rule }));
    }

    protected setSchedule(index: number, schedule: IncomeSchedule): void {
        this.schedules.update((schedules) =>
            schedules.map((candidate, position) => (position === index ? schedule : candidate))
        );
    }

    protected setSelect(cell: FieldCell | "plain", value: string): void {
        this.selectValues.update((values) => ({ ...values, [cell]: value }));
    }
}
