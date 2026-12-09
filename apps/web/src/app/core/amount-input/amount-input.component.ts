import type { ElementRef } from "@angular/core";
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    viewChild
} from "@angular/core";
import type { FormValueControl } from "@angular/forms/signals";
import { isConforming, ROUNDING_DIRECTIONS, roundingStep, suggest } from "@buddy/budget-core";
import type { AmountRounding, RoundingDirections } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { isDefined } from "@recursyve/nice-ts-utils";
import { HlmInput } from "@spartan-ng/helm/input";

import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { LanguageService } from "../i18n/language.service";
import { formatAmountForInput, parseAmountInput } from "./amount-text";
import { focusNextField } from "./focus-next-field";

/** The kinds of amounts: an income is rounded down when a correction is suggested, everything else up. */
export type AmountKind = keyof RoundingDirections;

let nextId = 0;

/**
 * `buddy-amount-input`: an amount in cents typed in the active language (`1 234,50` or `1,234.50`). It shows the
 * effective rounding step when amounts must be rounded, and, when the typed amount is not a multiple of it, proposes
 * the closest conforming amount in the direction of its kind (down for an income, up otherwise) — or the
 * `suggestedCents` an `AMOUNT_NOT_ROUNDED` answer of the API carries. The value changes when the typing is committed
 * (blur or Enter, which also moves to the next field); Escape restores it. It works with signal forms (`[formField]`)
 * and on its own (`[value]` + `(committed)`, for inline editing with autosave).
 */
@Component({
    selector: "buddy-amount-input",
    imports: [BuddyAmountPipe, HlmInput, TranslocoPipe],
    templateUrl: "./amount-input.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-w-0 flex-col gap-1" }
})
export class AmountInputComponent implements FormValueControl<number | null> {
    private readonly languageService = inject(LanguageService);

    /** Smaller input whose hints only show while focused or when something is wrong (grid cells, list rows). */
    public readonly compact = input(false, { transform: booleanAttribute });
    public readonly disabled = input(false, { transform: booleanAttribute });
    /** What an emptied input means: no amount (`clear`, for forms), the previous amount (`revert`) or `zero`. */
    public readonly empty = input<"clear" | "revert" | "zero">("clear");
    /** Id of the native input, for an external `<label for>`. */
    public readonly inputId = input<string>(`buddy-amount-${nextId++}`);
    /** Marks the field as invalid from outside (a validation error shown next to it). */
    public readonly invalid = input(false, { transform: booleanAttribute });
    public readonly kind = input<AmountKind>("expense");
    /** Accessible name when no `<label for>` names the input. */
    public readonly label = input<string>();
    public readonly rounding = input<AmountRounding>("exact");
    /** The correction an `AMOUNT_NOT_ROUNDED` answer suggested, which wins over the one computed here. */
    public readonly suggestedCents = input<number | null>(null);
    /** Emits the new amount when the typing is committed and changed it. */
    public readonly committed = output<number>();
    public readonly touch = output();
    public readonly value = model<number | null>(null);

    protected readonly hintId = computed(() => `${this.inputId()}-hint`);
    protected readonly focused = signal(false);
    protected readonly invalidText = signal(false);
    protected readonly step = computed(() => roundingStep(this.rounding()));
    protected readonly text = linkedSignal(() => formatAmountForInput(this.value(), this.languageService.language()));

    /** The conforming amount to propose for the current value, or `null` when it conforms. */
    protected readonly suggestion = computed((): number | null => {
        const value = this.value();
        if (!isDefined(value)) {
            return null;
        }
        const fromApi = this.suggestedCents();
        if (isDefined(fromApi) && fromApi !== value) {
            return fromApi;
        }
        if (isConforming(value, this.rounding())) {
            return null;
        }
        return suggest(value, this.rounding(), ROUNDING_DIRECTIONS[this.kind()]);
    });

    protected readonly showStepHint = computed(() => this.step() > 1 && (!this.compact() || this.focused()));
    protected readonly hasError = computed(() => this.invalid() || this.invalidText() || this.suggestion() !== null);

    private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>("field");

    /** Focuses the native input (signal forms call it to focus the first invalid field). */
    public focus(options?: FocusOptions): void {
        this.inputElement().nativeElement.focus(options);
    }

    protected applySuggestion(): void {
        const suggestion = this.suggestion();
        if (suggestion !== null) {
            this.setValue(suggestion);
        }
    }

    protected onBlur(): void {
        this.focused.set(false);
        this.commit();
        this.touch.emit();
    }

    protected onEnter(event: Event): void {
        event.preventDefault();
        if (this.commit()) {
            focusNextField(this.inputElement().nativeElement);
        }
    }

    protected onInput(event: Event): void {
        if (event.target instanceof HTMLInputElement) {
            this.text.set(event.target.value);
            this.invalidText.set(false);
        }
    }

    protected revert(): void {
        this.invalidText.set(false);
        this.showText(formatAmountForInput(this.value(), this.languageService.language()));
    }

    /** Reads the typed text; returns whether it was a valid amount (or nothing). */
    private commit(): boolean {
        const parsed = parseAmountInput(this.text());
        if (parsed.kind === "invalid") {
            this.invalidText.set(true);
            return false;
        }
        this.invalidText.set(false);
        if (parsed.kind === "empty") {
            switch (this.empty()) {
                case "clear": {
                    this.value.set(null);
                    break;
                }
                case "revert": {
                    this.revert();
                    break;
                }
                case "zero": {
                    this.setValue(0);
                    break;
                }
            }
            return true;
        }
        this.setValue(parsed.cents);
        return true;
    }

    /**
     * Shows a text in the input. The DOM is written too: when the text goes back to what was last rendered (typing,
     * then Escape), the binding sees no change and would leave the typed text on screen.
     */
    private showText(text: string): void {
        this.text.set(text);
        this.inputElement().nativeElement.value = text;
    }

    private setValue(cents: number): void {
        const changed = cents !== this.value();
        this.value.set(cents);
        this.showText(formatAmountForInput(cents, this.languageService.language()));
        if (changed) {
            this.committed.emit(cents);
        }
    }
}
