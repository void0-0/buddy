import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from "@angular/core";
import { ROUNDING_DIRECTIONS, roundingStep } from "@buddy/budget-core";
import type { RoundingDirections, RoundingImpact, RoundingImpactResponse } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowDown, lucideArrowUp, lucideCircleCheck, lucideTriangleAlert } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDialogImports } from "@spartan-ng/helm/dialog";

import { templateErrorMessage } from "../../monthly-budget/template/template-errors";
import type { TemplateNameSource } from "../../monthly-budget/template/template-errors";
import { AppConfigService } from "../app-config/app-config.service";
import { BuddyAmountPipe } from "../i18n/buddy-amount.pipe";
import { formatAmount } from "../i18n/format-amount";
import { LanguageService } from "../i18n/language.service";
import { impactItemLabel } from "./rounding-impact-item";

/** The kinds of amounts, in the order the dialog lists their rounding rule. */
const AMOUNT_KINDS: readonly (keyof RoundingDirections)[] = ["income", "expense", "share", "contribution"];

/**
 * What saving a rounding change does, shown before it is saved: the rule of each kind of amount (incomes rounded down,
 * everything else up), and for each household whose rounding changes the amounts that are rounded (before → after),
 * the template problems the rounding creates (such as contributions above a paycheck rounded down), and whether the
 * template becomes invalid (which blocks the next month). "Save" stores the setting and rounds the amounts at once;
 * generated months and archived households never change.
 */
@Component({
    selector: "buddy-rounding-impact-dialog",
    imports: [BuddyAmountPipe, HlmButton, HlmDialogImports, NgIcon, TranslocoPipe],
    templateUrl: "./rounding-impact-dialog.component.html",
    providers: [provideIcons({ lucideArrowDown, lucideArrowUp, lucideCircleCheck, lucideTriangleAlert })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoundingImpactDialogComponent {
    private readonly appConfig = inject(AppConfigService);
    private readonly language = inject(LanguageService);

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

    protected readonly households = computed(() => {
        const language = this.language.language();
        const { currency } = this.appConfig.config();
        const format = (cents: number): string => formatAmount(cents, language, currency);
        return (this.impact()?.households ?? []).map((household) => {
            const names = namesOf(household.impact);
            return {
                ...household,
                changes: household.impact.changes.map((change) => ({ ...change, label: impactItemLabel(change) })),
                newErrors: household.impact.newErrors.map((error) => templateErrorMessage(error, names, format))
            };
        });
    });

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

/** The names the rewritten amounts carry, for the messages of the template problems. */
function namesOf(impact: RoundingImpact): TemplateNameSource {
    const names: { [K in keyof TemplateNameSource]: Map<string, string> } = {
        fixedExpenses: new Map(),
        incomes: new Map(),
        participants: new Map(),
        variableExpenses: new Map()
    };
    for (const { expenseName, incomeName, participantName, target } of impact.changes) {
        switch (target.kind) {
            case "contribution":
            case "income": {
                names.incomes.set(target.incomeId, incomeName ?? "?");
                break;
            }
            case "fixedExpense": {
                names.fixedExpenses.set(target.expenseId, expenseName ?? "?");
                break;
            }
            case "share": {
                names.participants.set(target.participantId, participantName ?? "?");
                break;
            }
            case "variableExpense": {
                names.variableExpenses.set(target.expenseId, expenseName ?? "?");
                break;
            }
        }
    }
    const list = (map: ReadonlyMap<string, string>): { id: string; name: string }[] =>
        [...map].map(([id, name]) => ({ id, name }));
    return {
        fixedExpenses: list(names.fixedExpenses),
        incomes: list(names.incomes),
        participants: list(names.participants),
        variableExpenses: list(names.variableExpenses)
    };
}
