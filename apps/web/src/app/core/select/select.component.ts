import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import { HlmSelectImports } from "@spartan-ng/helm/select";

/** An option of a {@link SelectComponent}: its value and its label, already translated. */
export interface SelectOption<T extends string = string> {
    readonly label: string;
    readonly value: T;
}

let nextId = 0;

/**
 * A single choice among a few options (spartan select): `[options]`, `[value]` and `(valueChange)`. The trigger shows
 * the label of the chosen option. Name it with `label` (or an external `<label for="triggerId">`).
 */
@Component({
    selector: "buddy-select",
    imports: [HlmSelectImports],
    templateUrl: "./select.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "block min-w-0" }
})
export class SelectComponent<T extends string = string> {
    public readonly disabled = input(false, { transform: booleanAttribute });
    /** Accessible name of the trigger. */
    public readonly label = input<string>();
    public readonly options = input.required<readonly SelectOption<T>[]>();
    public readonly placeholder = input("");
    public readonly size = input<"default" | "sm">("default");
    public readonly triggerId = input(`buddy-select-${nextId++}`);
    public readonly value = input<T | null>(null);
    public readonly valueChange = output<T>();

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
