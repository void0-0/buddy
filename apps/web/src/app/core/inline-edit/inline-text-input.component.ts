import type { ElementRef } from "@angular/core";
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    linkedSignal,
    output,
    signal,
    viewChild
} from "@angular/core";
import { nameSchema } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmInput } from "@spartan-ng/helm/input";
import { type } from "arktype";
import type { Type } from "arktype";

import { focusNextField } from "../amount-input/focus-next-field";
import { arkErrorMessage } from "../forms/ark-validator";
import { FloatingFieldComponent } from "../forms/floating-field/floating-field.component";

let nextId = 0;

/**
 * A text edited in place, in a `buddy-floating-field` with its visible `label` (required, with its asterisk, unless
 * `optional`), saved when it is committed (blur or Enter, which also moves to the next field) and validated with an
 * ArkType schema (a name by default) before `saved` is emitted. Escape restores the saved value. An error from the API
 * (`NAME_ALREADY_USED`...) is shown under it through `errorKey`.
 */
@Component({
    selector: "buddy-inline-text-input",
    imports: [FloatingFieldComponent, HlmInput, TranslocoPipe],
    templateUrl: "./inline-text-input.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-w-0 flex-col gap-1" }
})
export class InlineTextInputComponent {
    /** A more precise accessible name than the visible label, which it contains ("Name of Rent"). */
    public readonly ariaLabel = input<string>();
    public readonly disabled = input(false, { transform: booleanAttribute });
    /** Transloco key of an error to show (from the API), until the next commit. */
    public readonly errorKey = input<string | null>(null);
    public readonly inputId = input<string>(`buddy-inline-text-${nextId++}`);
    /** The visible floating label, short ("Name"). */
    public readonly label = input.required<string>();
    /** An empty text is allowed and saved as `null` (an optional note). */
    public readonly optional = input(false, { transform: booleanAttribute });
    /** An example ("Ex: Rent"), shown while the input is focused and empty. */
    public readonly placeholder = input.required<string>();
    public readonly schema = input<Type<string>>(nameSchema);
    public readonly value = input<string | null>(null);
    /** Emits the new text (trimmed; `null` for an emptied optional text) once it is valid and changed. */
    public readonly saved = output<string | null>();

    protected readonly text = linkedSignal(() => this.value() ?? "");
    protected readonly validation = signal<{ key: string; params: Record<string, number | string> } | null>(null);
    protected readonly errorId = computed(() => `${this.inputId()}-error`);
    protected readonly shownError = computed(() => {
        const validation = this.validation();
        if (validation !== null) {
            return validation;
        }
        const key = this.errorKey();
        return key === null ? null : { key, params: {} };
    });

    private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");

    protected onEnter(event: Event): void {
        event.preventDefault();
        if (this.commit()) {
            focusNextField(this.field().nativeElement);
        }
    }

    protected onInput(event: Event): void {
        if (event.target instanceof HTMLInputElement) {
            this.text.set(event.target.value);
        }
    }

    protected revert(): void {
        this.validation.set(null);
        this.showText(this.value() ?? "");
    }

    /** Shows a text in the input, writing the DOM too (the binding misses a return to the last rendered text). */
    private showText(text: string): void {
        this.text.set(text);
        this.field().nativeElement.value = text;
    }

    /** Validates and emits the typed text; returns whether it is valid. */
    protected commit(): boolean {
        const trimmed = this.text().trim();
        if (this.optional() && trimmed === "") {
            this.validation.set(null);
            if (this.value() !== null && this.value() !== "") {
                this.saved.emit(null);
            }
            return true;
        }
        const result = this.schema()(trimmed);
        if (result instanceof type.errors) {
            const issue = result.issues[0];
            const message =
                issue === undefined ? { messageKey: "validation.invalid", params: {} } : arkErrorMessage(issue);
            this.validation.set({ key: message.messageKey, params: { ...message.params } });
            return false;
        }
        this.validation.set(null);
        this.showText(result);
        if (result !== this.value()) {
            this.saved.emit(result);
        }
        return true;
    }
}
