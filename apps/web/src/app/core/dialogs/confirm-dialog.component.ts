import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";
import { HlmAlertDialogImports } from "@spartan-ng/helm/alert-dialog";

/**
 * A short confirmation (spartan alert dialog), opened and closed by its parent through `open`. "Confirm" emits
 * `confirmed`; "Cancel", Escape or a click outside emit `cancelled`. The parent closes it in both cases (and may keep
 * it open with `busy` while the confirmed action runs). Extra content (a list of what will change) is projected
 * between the description and the buttons.
 */
@Component({
    selector: "buddy-confirm-dialog",
    imports: [HlmAlertDialogImports, TranslocoPipe],
    templateUrl: "./confirm-dialog.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConfirmDialogComponent {
    public readonly busy = input(false, { transform: booleanAttribute });
    /** Transloco key of the cancel button (`common.cancel` by default). */
    public readonly cancelKey = input("common.cancel");
    /** Transloco key of the confirm button. */
    public readonly confirmKey = input("common.confirm");
    /** Already translated. */
    public readonly description = input<string>();
    /** Styles the confirm button as destructive (deleting, freezing). */
    public readonly destructive = input(false, { transform: booleanAttribute });
    /** Only informs: a single button (the confirm key, "OK"), no cancel. */
    public readonly informational = input(false, { transform: booleanAttribute });
    public readonly open = input(false, { transform: booleanAttribute });
    /** Already translated. */
    public readonly title = input.required<string>();
    public readonly cancelled = output();
    public readonly confirmed = output();

    protected readonly state = computed(() => (this.open() ? "open" : "closed"));

    protected confirm(): void {
        this.confirmed.emit();
    }

    /**
     * The dialog closed. When the parent still holds it open, it closed by itself (Cancel, Escape, outside click): that
     * is a cancellation. When the parent closed it, `open` is already false and nothing is emitted.
     */
    protected onClosed(): void {
        if (this.open()) {
            this.cancelled.emit();
        }
    }
}
