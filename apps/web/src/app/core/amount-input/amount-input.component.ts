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

import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { LanguageService } from "../i18n/language.service";
import { formatAmountForInput, parseAmountInput } from "./amount-text";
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
 * `buddy-amount-input`: an amount in cents typed in the active language (`1 234,50` or `1,234.50`). The value changes
 * when the typing is committed (blur or Enter, which also moves to the next field); Escape restores it. A committed
 * amount is rounded to the effective rounding step in the direction of its kind (down for an income, up otherwise),
 * and a discreet note says so for a few seconds ("Rounded from 17.55 to 18.00"). It shows the step when amounts must
 * be rounded. It works with signal forms (`[formField]`) and on its own (`[value]` + `(committed)`, for inline
 * editing with autosave).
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
    /** Emits the new amount when the typing is committed and changed it. */
    public readonly committed = output<number>();
    public readonly touch = output();
    public readonly value = model<number | null>(null);

    protected readonly hintId = computed(() => `${this.inputId()}-hint`);
    protected readonly focused = signal(false);
    protected readonly invalidText = signal(false);
    /** The rounding applied to the last committed amount, shown for {@link ROUNDED_NOTE_DURATION_MS}. */
    protected readonly roundedNote = signal<RoundedNote | null>(null);
    protected readonly step = computed(() => roundingStep(this.rounding()));
    protected readonly text = linkedSignal(() => formatAmountForInput(this.value(), this.languageService.language()));

    protected readonly showStepHint = computed(() => this.step() > 1 && (!this.compact() || this.focused()));
    protected readonly hasError = computed(() => this.invalid() || this.invalidText());

    private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>("field");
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
