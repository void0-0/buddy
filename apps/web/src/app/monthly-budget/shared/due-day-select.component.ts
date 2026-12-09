import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import type { DayOfMonthRule } from "@buddy/contracts";
import { TranslocoService } from "@jsverse/transloco";

import { LanguageService } from "../../core/i18n/language.service";
import { SelectComponent } from "../../core/select/select.component";
import type { SelectOption } from "../../core/select/select.component";
import { DAYS_OF_MONTH, ordinalDay } from "./day-labels";

/** The select value of "no due date". */
const NONE = "none";

/** The select value of "last day of the month". */
const LAST = "last";

let nextId = 0;

/**
 * When an expense is due: a day of the month (1st to 31st, falling back to the last day in shorter months), the last
 * day, or — for a variable expense (`allowNone`) — no due date.
 */
@Component({
    selector: "buddy-due-day-select",
    imports: [SelectComponent],
    templateUrl: "./due-day-select.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "block min-w-0" }
})
export class DueDaySelectComponent {
    private readonly language = inject(LanguageService).language;
    private readonly transloco = inject(TranslocoService);

    public readonly allowNone = input(false, { transform: booleanAttribute });
    public readonly disabled = input(false, { transform: booleanAttribute });
    public readonly label = input<string>();
    public readonly triggerId = input(`buddy-due-day-${nextId++}`);
    public readonly value = input<DayOfMonthRule | null>(null);
    public readonly changed = output<DayOfMonthRule | null>();

    private readonly translations = toSignal(this.transloco.selectTranslation());

    protected readonly selected = computed(() => dueDayValue(this.value()));
    protected readonly options = computed((): SelectOption[] => {
        this.translations();
        const language = this.language();
        const options: SelectOption[] = [];
        if (this.allowNone()) {
            options.push({ label: this.transloco.translate("dueDay.none"), value: NONE });
        }
        options.push(
            ...DAYS_OF_MONTH.map((day) => ({
                label: this.transloco.translate("dueDay.day", { day: ordinalDay(day, language) }),
                value: String(day)
            })),
            { label: this.transloco.translate("dueDay.last"), value: LAST }
        );
        return options;
    });

    protected onChange(value: string): void {
        this.changed.emit(dueDayRule(value));
    }
}

/** The due day rule of a select value. */
export function dueDayRule(value: string): DayOfMonthRule | null {
    if (value === NONE) {
        return null;
    }
    if (value === LAST) {
        return { kind: "last" };
    }
    return { day: Number.parseInt(value, 10), kind: "day" };
}

/** The select value of a due day rule. */
export function dueDayValue(rule: DayOfMonthRule | null): string {
    if (rule === null) {
        return NONE;
    }
    return rule.kind === "last" ? LAST : String(rule.day);
}
