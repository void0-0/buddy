import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { occurrencesInMonth, parseMonth } from "@buddy/budget-core";
import { isoDateSchema, WEEKDAYS } from "@buddy/contracts";
import type { IncomeSchedule, Weekday } from "@buddy/contracts";
import { TranslocoPipe, TranslocoService } from "@jsverse/transloco";
import { HlmInput } from "@spartan-ng/helm/input";
import { type } from "arktype";

import { FloatingFieldComponent } from "../../core/forms/floating-field/floating-field.component";
import { BuddyDatePipe } from "../../core/i18n/buddy-date.pipe";
import { LanguageService } from "../../core/i18n/language.service";
import { SelectComponent } from "../../core/select/select.component";
import type { SelectOption } from "../../core/select/select.component";
import { Clock } from "../../core/time/clock.service";
import { DAYS_OF_MONTH, ordinalDay, weekdayName } from "./day-labels";
import { SCHEDULE_KINDS, scheduleOfKind, WEEKDAY_POSITIONS } from "./income-schedules";
import type { ScheduleKind } from "./income-schedules";

let nextId = 0;

/**
 * When an income is paid, every kind of schedule: the 1st, the 15th, the last day, a day of the month, the nth or the
 * last given weekday, or every two weeks from an anchor paycheck date (past or future). Under it, the paychecks of the
 * current month preview the choice. Every part has its floating label and is required (the anchor date's label stays
 * up: the browser shows its own date format). Emits each complete schedule.
 */
@Component({
    selector: "buddy-schedule-editor",
    imports: [BuddyDatePipe, FloatingFieldComponent, HlmInput, SelectComponent, TranslocoPipe],
    templateUrl: "./schedule-editor.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-w-0 flex-col gap-2" }
})
export class ScheduleEditorComponent {
    private readonly clock = inject(Clock);
    private readonly language = inject(LanguageService).language;
    private readonly transloco = inject(TranslocoService);

    public readonly disabled = input(false, { transform: booleanAttribute });
    public readonly idPrefix = input(`buddy-schedule-${nextId++}`);
    public readonly value = input.required<IncomeSchedule>();
    public readonly changed = output<IncomeSchedule>();

    private readonly translations = toSignal(this.transloco.selectTranslation());

    protected readonly kindOptions = computed((): SelectOption<ScheduleKind>[] => {
        this.translations();
        return SCHEDULE_KINDS.map((kind) => ({
            label: this.transloco.translate(`schedule.kinds.${kind}`),
            value: kind
        }));
    });

    protected readonly dayOptions = computed((): SelectOption[] => {
        const language = this.language();
        return DAYS_OF_MONTH.map((day) => ({ label: ordinalDay(day, language), value: String(day) }));
    });

    protected readonly positionOptions = computed((): SelectOption[] => {
        this.translations();
        return WEEKDAY_POSITIONS.map((n) => ({
            label: this.transloco.translate(`schedule.positions.${n}`),
            value: String(n)
        }));
    });

    protected readonly weekdayOptions = computed((): SelectOption<Weekday>[] => {
        const language = this.language();
        return WEEKDAYS.map((weekday) => ({ label: weekdayName(weekday, language), value: weekday }));
    });

    /** The paychecks of the current month with this schedule. */
    protected readonly preview = computed(() => {
        const { month, year } = parseMonth(this.clock.currentMonth());
        return occurrencesInMonth(this.value(), year, month);
    });

    protected changeAnchor(event: Event): void {
        if (!(event.target instanceof HTMLInputElement)) {
            return;
        }
        const anchorDate = isoDateSchema(event.target.value);
        if (!(anchorDate instanceof type.errors)) {
            this.changed.emit({ anchorDate, kind: "biweekly" });
        }
    }

    protected changeDay(value: string): void {
        this.changed.emit({ day: Number.parseInt(value, 10), kind: "day" });
    }

    protected changeKind(kind: ScheduleKind): void {
        this.changed.emit(scheduleOfKind(kind, this.value(), this.clock.today()));
    }

    protected changePosition(value: string): void {
        const schedule = this.value();
        if (schedule.kind === "nthWeekday") {
            const n = WEEKDAY_POSITIONS.find((position) => String(position) === value) ?? 1;
            this.changed.emit({ ...schedule, n });
        }
    }

    protected changeWeekday(weekday: Weekday): void {
        const schedule = this.value();
        if (schedule.kind === "nthWeekday" || schedule.kind === "lastWeekday") {
            this.changed.emit({ ...schedule, weekday });
        }
    }
}
