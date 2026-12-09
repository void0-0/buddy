import { booleanAttribute, ChangeDetectionStrategy, Component, input } from "@angular/core";
import { HlmField } from "@spartan-ng/helm/field";
import { HlmLabel } from "@spartan-ng/helm/label";

/**
 * `buddy-floating-field`: a field with a floating label, Material style. The label sits inside the field while it is
 * empty and not focused, then moves up when it is focused, when it has a value (an input whose placeholder is no
 * longer shown) or when `floated` is set (a date input, a select with a value). A required field shows a discreet
 * asterisk after its label; the control itself carries `aria-required`. Project the control (an `hlmInput` or an
 * `hlm-select-trigger`, sized to 48 px by the `[data-floating-field]` rules of `src/tailwind.css`, which also hide its
 * placeholder until it is focused) and keep its messages right after this component.
 */
@Component({
    selector: "buddy-floating-field",
    imports: [HlmLabel],
    templateUrl: "./floating-field.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "min-w-0" },
    hostDirectives: [HlmField]
})
export class FloatingFieldComponent {
    /** Id of the projected control the label names. */
    public readonly for = input.required<string>();
    /** Keeps the label up whatever the control shows (a date input, a select with a value). */
    public readonly floated = input(false, { transform: booleanAttribute });
    /** Shows the label in the error color (the control is invalid, its error shown next to it). */
    public readonly invalid = input(false, { transform: booleanAttribute });
    /** The visible label, short ("Amount"); a more precise accessible name may go on the control. */
    public readonly label = input.required<string>();
    /** Shows the required asterisk after the label. */
    public readonly required = input(false, { transform: booleanAttribute });
}
