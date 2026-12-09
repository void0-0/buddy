import { NgTemplateOutlet } from "@angular/common";
import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output, signal } from "@angular/core";
import { HlmSelectImports } from "@spartan-ng/helm/select";

import { FloatingFieldComponent } from "../forms/floating-field/floating-field.component";

/** An option of a {@link SelectComponent}: its value and its label, already translated. */
export interface SelectOption<T extends string = string> {
    readonly label: string;
    readonly value: T;
}

let nextId = 0;

/**
 * A single choice among a few options (spartan select): `[options]`, `[value]` and `(valueChange)`. The trigger shows
 * the label of the chosen option, in a `buddy-floating-field` with its visible `label` (up once an option is chosen or
 * the list is open, when the placeholder shows) and the asterisk when `required`. A `plain` select (a selector that is
 * not a form field, such as the month selector) has no floating label: `label` is then the trigger's accessible name.
 */
@Component({
    selector: "buddy-select",
    imports: [FloatingFieldComponent, HlmSelectImports, NgTemplateOutlet],
    templateUrl: "./select.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "block min-w-0" }
})
export class SelectComponent<T extends string = string> {
    /** A more precise accessible name than the visible label, which it contains ("Account of Rent"). */
    public readonly ariaLabel = input<string>();
    public readonly disabled = input(false, { transform: booleanAttribute });
    /** The visible floating label, short ("Account"); the accessible name of a `plain` select. */
    public readonly label = input<string>();
    public readonly options = input.required<readonly SelectOption<T>[]>();
    /** An example ("Ex: The 1st"), shown once the label is up and no option is chosen. */
    public readonly placeholder = input("");
    /** A selector without a floating label (not a form field). */
    public readonly plain = input(false, { transform: booleanAttribute });
    /** Shows the required asterisk after the label and sets `aria-required` on the trigger. */
    public readonly required = input(false, { transform: booleanAttribute });
    public readonly size = input<"default" | "sm">("default");
    public readonly triggerId = input(`buddy-select-${nextId++}`);
    public readonly value = input<T | null>(null);
    public readonly valueChange = output<T>();

    /** Whether the list of options is open. */
    protected readonly open = signal(false);
    /** The label goes up once an option is chosen or while the list is open. */
    protected readonly floated = computed(() => this.value() !== null || this.open());

    protected readonly itemToString = computed(() => {
        const labels = new Map(this.options().map((option) => [option.value, option.label]));
        return (value: T): string => labels.get(value) ?? "";
    });

    protected onValueChange(value: T | null | undefined): void {
        if (value !== null && value !== undefined && value !== this.value()) {
            this.valueChange.emit(value);
        }
    }
}
