import type { ElementRef } from "@angular/core";
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
    linkedSignal,
    model,
    output,
    signal,
    viewChild
} from "@angular/core";
import type { FormValueControl } from "@angular/forms/signals";
import { ROUNDING_DIRECTIONS, roundingStep, suggest } from "@buddy/budget-core";
import type { AmountRounding, RoundingDirections } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmInput } from "@spartan-ng/helm/input";
import { NgxMaskDirective, provideNgxMask } from "ngx-mask";

import { FloatingFieldComponent } from "../forms/floating-field/floating-field.component";
import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { LanguageService } from "../i18n/language.service";
import type { Language } from "../i18n/languages";
import { amountSeparators, formatAmountForInput, parseAmountInput } from "./amount-text";
import { focusNextField } from "./focus-next-field";

/** The kinds of amounts: an income is rounded down, everything else up. */
export type AmountKind = keyof RoundingDirections;

/** How long the "rounded from … to …" note stays under the input. */
export const ROUNDED_NOTE_DURATION_MS = 4000;

/** An amount the input rounded when it was committed: what was typed and what was kept. */
export interface RoundedNote {
    readonly from: number;
    readonly to: number;
}

let nextId = 0;

/**
 * `buddy-amount-input`: an amount in cents typed in the active language (`1 234,50` or `1,234.50`), in a
 * `buddy-floating-field` with its visible `label`. An `ngx-mask` mask lets only digits and the language's separators
 * in (two decimals at most, no minus sign), as typed or pasted; `parseAmountInput` still reads the text when it is
 * committed (blur or Enter, which also moves to the next field); Escape restores it. An empty input is 0, and 0 shows
 * as an empty input with the localized zero as placeholder ("0.00", "0,00"), so an amount is never required. A
 * committed amount is rounded to the effective rounding step in the direction of its kind (down for an income, up
 * otherwise), and a discreet note says so for a few seconds ("Rounded from 17.55 to 18.00"). It shows the step while
 * focused when amounts must be rounded. It works with signal forms (`[formField]`) and on its own (`[value]` +
 * `(committed)`, for inline editing with autosave).
 */
@Component({
    selector: "buddy-amount-input",
    imports: [BuddyAmountPipe, FloatingFieldComponent, HlmInput, NgxMaskDirective, TranslocoPipe],
    templateUrl: "./amount-input.component.html",
    providers: [provideNgxMask()],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex min-w-0 flex-col gap-1" }
})
export class AmountInputComponent implements FormValueControl<number> {
    private readonly languageService = inject(LanguageService);

    /** A more precise accessible name than the visible label, which it contains ("Amount of Rent"). */
    public readonly ariaLabel = input<string>();
    public readonly disabled = input(false, { transform: booleanAttribute });
    /** Id of the native input, which the floating label names. */
    public readonly inputId = input<string>(`buddy-amount-${nextId++}`);
    /** Marks the field as invalid from outside (a validation error shown next to it). */
    public readonly invalid = input(false, { transform: booleanAttribute });
    public readonly kind = input<AmountKind>("expense");
    /** The visible floating label, short ("Amount"). */
    public readonly label = input.required<string>();
    public readonly rounding = input<AmountRounding>("exact");
    /** Emits the new amount when the typing is committed and changed it. */
    public readonly committed = output<number>();
    public readonly touch = output();
    public readonly value = model<number>(0);

    protected readonly hintId = computed(() => `${this.inputId()}-hint`);
    protected readonly focused = signal(false);
    protected readonly invalidText = signal(false);
    /** The localized zero, which an empty input stands for. */
    protected readonly placeholder = computed(() => formatAmountForInput(0, this.languageService.language()));
    /** The separators the mask types, the very ones {@link formatAmountForInput} writes. */
    protected readonly separators = computed(() => maskSeparators(this.languageService.language()));
    /** The rounding applied to the last committed amount, shown for {@link ROUNDED_NOTE_DURATION_MS}. */
    protected readonly roundedNote = signal<RoundedNote | null>(null);
    protected readonly step = computed(() => roundingStep(this.rounding()));
    /** The text of the current amount, which the mask shows whenever the amount changes (not while typing). */
    protected readonly displayed = computed(() => amountText(this.value(), this.languageService.language()));
    /** What the input holds: the typed text, back to {@link displayed} when the amount changes. */
    protected readonly text = linkedSignal(() => this.displayed());

    protected readonly showStepHint = computed(() => this.step() > 1 && this.focused());
    protected readonly hasError = computed(() => this.invalid() || this.invalidText());

    private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>("field");
    private readonly mask = viewChild.required(NgxMaskDirective);
    private noteTimer: ReturnType<typeof setTimeout> | null = null;

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.clearRoundedNote();
        });
    }

    /** Focuses the native input (signal forms call it to focus the first invalid field). */
    public focus(options?: FocusOptions): void {
        this.inputElement().nativeElement.focus(options);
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
            this.clearRoundedNote();
        }
    }

    protected revert(): void {
        this.invalidText.set(false);
        this.showText(amountText(this.value(), this.languageService.language()));
    }

    /** Reads the typed text (nothing is 0); returns whether it was a valid amount. */
    private commit(): boolean {
        // The mask rewrites the input on some keys (a selection deleted with Backspace) without an input event.
        this.text.set(this.inputElement().nativeElement.value);
        const parsed = parseAmountInput(this.text());
        if (parsed.kind === "invalid") {
            this.invalidText.set(true);
            return false;
        }
        this.invalidText.set(false);
        if (parsed.kind === "empty") {
            this.setValue(0);
            return true;
        }
        const rounded = suggest(parsed.cents, this.rounding(), ROUNDING_DIRECTIONS[this.kind()]);
        if (rounded !== parsed.cents) {
            this.showRoundedNote({ from: parsed.cents, to: rounded });
        }
        this.setValue(rounded);
        return true;
    }

    private clearRoundedNote(): void {
        if (this.noteTimer !== null) {
            clearTimeout(this.noteTimer);
            this.noteTimer = null;
        }
        this.roundedNote.set(null);
    }

    private showRoundedNote(note: RoundedNote): void {
        this.clearRoundedNote();
        this.roundedNote.set(note);
        this.noteTimer = setTimeout(() => {
            this.noteTimer = null;
            this.roundedNote.set(null);
        }, ROUNDED_NOTE_DURATION_MS);
    }

    /**
     * Shows a text in the input, through the mask so it keeps its state in step. The input is written even when the
     * text goes back to what was last rendered (typing, then Escape), which the binding would see as no change.
     */
    private showText(text: string): void {
        this.text.set(text);
        this.mask().writeValue(text);
        this.inputElement().nativeElement.value = text;
    }

    private setValue(cents: number): void {
        const changed = cents !== this.value();
        this.value.set(cents);
        this.showText(amountText(cents, this.languageService.language()));
        if (changed) {
            this.committed.emit(cents);
        }
    }
}

/** The text of an amount in an input: empty for 0, which the placeholder shows. */
function amountText(cents: number, language: Language): string {
    return cents === 0 ? "" : formatAmountForInput(cents, language);
}

/** The separators of a language, in the mask's types (its decimal marker is `.` or `,`). */
function maskSeparators(language: Language): { decimalMarker: "," | "."; thousandSeparator: string } {
    const { decimalMarker, thousandSeparator } = amountSeparators(language);
    return { decimalMarker: decimalMarker === "," ? "," : ".", thousandSeparator };
}
