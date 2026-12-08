import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";
import type { FieldTree } from "@angular/forms/signals";
import { TranslocoPipe } from "@jsverse/transloco";

import { isArkFieldError } from "./ark-validator";

/**
 * The translated validation errors of a signal-form field, shown once the field was touched: put it right under the
 * input. Errors that do not come from `arkValidator` are shown with their own message.
 */
@Component({
    selector: "buddy-field-errors",
    imports: [TranslocoPipe],
    templateUrl: "./field-errors.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class FieldErrorsComponent {
    public readonly field = input.required<FieldTree<unknown>>();
    public readonly id = input<string>();

    protected readonly messages = computed(() => {
        const state = this.field()();
        if (!state.touched()) {
            return [];
        }
        return state
            .errors()
            .map((error) =>
                isArkFieldError(error)
                    ? { key: error.messageKey, params: error.params }
                    : { key: error.message ?? "validation.invalid", params: {} }
            );
    });
}
