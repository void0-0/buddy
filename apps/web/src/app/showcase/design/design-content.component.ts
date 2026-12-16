import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { TranslocoPipe, TranslocoService } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucidePlus } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";
import { HlmTableImports } from "@spartan-ng/helm/table";

import { BUDOU_STATES, BudouComponent } from "../../core/budou/budou.component";
import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { DesignSectionComponent } from "./design-section.component";

/** A row of the table sample: an expense, its account and its amount in cents. */
interface SampleExpense {
    readonly account: string;
    readonly amountCents: number;
    readonly id: string;
    readonly name: string;
}

/** The sample expenses of the table, named by Transloco key. */
const SAMPLE_EXPENSES = [
    { account: "joint", amountCents: 145_000, id: "rent" },
    { account: "joint", amountCents: 8999, id: "internet" },
    { account: "personal", amountCents: 1599, id: "streaming" }
] as const;

/** Loading placeholders, empty states, Budou in every mood and size, and a table of amounts. */
@Component({
    selector: "buddy-design-content",
    imports: [
        BudouComponent,
        BuddyAmountPipe,
        DesignSectionComponent,
        EmptyStateComponent,
        HlmButton,
        HlmSkeleton,
        HlmTableImports,
        NgIcon,
        TranslocoPipe
    ],
    templateUrl: "./design-content.component.html",
    providers: [provideIcons({ lucidePlus })],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class DesignContentComponent {
    private readonly transloco = inject(TranslocoService);
    private readonly translations = toSignal(this.transloco.selectTranslation());

    /** The skeleton heights the pages use while they load. */
    protected readonly skeletons = ["h-16", "h-24", "h-40"] as const;
    protected readonly budouStates = BUDOU_STATES;
    /** The sizes Budou is shown at: a banner, a card, an empty state. */
    protected readonly budouSizes = ["size-12", "size-24", "size-40"] as const;

    protected readonly expenses = computed((): SampleExpense[] => {
        this.translations();
        return SAMPLE_EXPENSES.map((expense) => ({
            account: this.transloco.translate(`showcase.design.fields.accounts.${expense.account}`),
            amountCents: expense.amountCents,
            id: expense.id,
            name: this.transloco.translate(`showcase.design.table.expenses.${expense.id}`)
        }));
    });
    protected readonly totalCents = SAMPLE_EXPENSES.reduce((total, expense) => total + expense.amountCents, 0);
}
