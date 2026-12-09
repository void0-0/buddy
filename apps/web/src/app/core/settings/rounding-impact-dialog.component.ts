import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";
import { ROUNDING_DIRECTIONS, roundingStep } from "@buddy/budget-core";
import type { RoundingDirections, RoundingImpactResponse } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowDown, lucideArrowUp, lucideCircleCheck, lucideTriangleAlert } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDialogImports } from "@spartan-ng/helm/dialog";

import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { impactItemLabel } from "./rounding-impact-item";

/** The kinds of amounts, in the order the dialog lists their rounding rule. */
const AMOUNT_KINDS: readonly (keyof RoundingDirections)[] = ["income", "expense", "share", "contribution"];

/**
 * What saving a rounding change does, shown before it is saved: the rule of each kind of amount (incomes rounded down,
 * everything else up), and per household the amounts that will no longer conform and whether the template becomes
 * invalid (which blocks the next month). Nothing is rewritten: "Save" only stores the setting.
 */
@Component({
    selector: "buddy-rounding-impact-dialog",
    imports: [BuddyAmountPipe, HlmButton, HlmDialogImports, NgIcon, TranslocoPipe],
    templateUrl: "./rounding-impact-dialog.component.html",
    providers: [provideIcons({ lucideArrowDown, lucideArrowUp, lucideCircleCheck, lucideTriangleAlert })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoundingImpactDialogComponent {
    public readonly busy = input(false, { transform: booleanAttribute });
    /** The preview to show; the dialog is open while it is set. */
    public readonly impact = input<RoundingImpactResponse | null>(null);
    public readonly cancelled = output();
    public readonly confirmed = output();

    protected readonly state = computed(() => (this.impact() === null ? "closed" : "open"));
    protected readonly step = computed(() => {
        const impact = this.impact();
        return impact === null ? 1 : roundingStep(impact.rounding);
    });

    /** The rounding rule of each kind of amount (the same for every household). */
    protected readonly rules = computed(() => {
        const directions = this.impact()?.households[0]?.impact.directions;
        return AMOUNT_KINDS.map((kind) => ({
            direction: directions?.[kind] ?? ROUNDING_DIRECTIONS[kind],
            kind
        }));
    });

    protected readonly households = computed(() =>
        (this.impact()?.households ?? []).map((household) => ({
            ...household,
            items: household.impact.items.map((item) => ({ ...item, label: impactItemLabel(item) }))
        }))
    );

    protected cancel(): void {
        this.cancelled.emit();
    }

    protected confirm(): void {
        this.confirmed.emit();
    }

    protected onClosed(): void {
        if (this.impact() !== null) {
            this.cancelled.emit();
        }
    }
}
