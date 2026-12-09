import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    Injector,
    input,
    resource,
    signal
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { Api, generateBudgetMonth, getBudgetMonth, listBudgetMonths, updateBudgetMonthLine } from "@buddy/api-client";
import type { BudgetMonthDetail, BudgetMonthLine, Month } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import {
    lucideCalendarPlus,
    lucideChevronLeft,
    lucideChevronRight,
    lucideLayoutGrid,
    lucideRefreshCw,
    lucideSnowflake
} from "@ng-icons/lucide";
import { HlmBadge } from "@spartan-ng/helm/badge";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmCheckbox } from "@spartan-ng/helm/checkbox";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";

import { AppConfigService } from "../../core/app-config/app-config.service";
import { BudouComponent } from "../../core/budou/budou.component";
import { ConfirmDialogComponent } from "../../core/dialogs/confirm-dialog.component";
import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { toApiError } from "../../core/errors/api-error";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { householdResource } from "../../core/households/household-resource";
import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { BuddyDatePipe } from "../../core/i18n/buddy-date.pipe";
import { formatDate } from "../../core/i18n/format-date";
import { LanguageService } from "../../core/i18n/language.service";
import { Notifier } from "../../core/notifications/notifier.service";
import { RealtimeService } from "../../core/realtime/realtime.service";
import { SelectComponent } from "../../core/select/select.component";
import type { SelectOption } from "../../core/select/select.component";
import { Clock } from "../../core/time/clock.service";
import {
    accountSummaries,
    budgetMonthProgress,
    isFullyPaid,
    needsArchiveConfirmation,
    paycheckViews,
    withLinePaid
} from "./budget-month-view";

/** date-fns pattern of a month name in the selector and the title. */
const MONTH_PATTERN = "MMMM yyyy";

/** The line waiting for the freeze confirmation, and its checkbox to untick on cancel. */
interface PendingFreeze {
    readonly checkbox: ResettableCheckbox;
    readonly line: BudgetMonthLine;
}

/** A checkbox whose shown state can be put back after a refused or cancelled tick. */
interface ResettableCheckbox {
    writeValue(value: boolean): void;
}

/** How a tick ended: accepted, refused, or refused because it would freeze the month without confirmation. */
type TickOutcome = "confirmationRequired" | "failed" | "ticked";

/**
 * The Months page, phone-first: the transfers of a budget month grouped by paycheck (date order; a third biweekly
 * paycheck is a surplus with no transfer), ticked in one click (optimistic). Around them: the month selector (the
 * generated months; the API's `defaultMonth` unless `?month=` picks one), the progress, the totals per account,
 * "generate" for a missing current or next month and "regenerate" while nothing is ticked. Ticking the last line of a
 * late month first asks to confirm that the month will be frozen; an archived month is read-only. Budou celebrates a
 * fully ticked month.
 */
@Component({
    selector: "buddy-months-page",
    imports: [
        BudouComponent,
        BuddyAmountPipe,
        BuddyDatePipe,
        ConfirmDialogComponent,
        EmptyStateComponent,
        HlmBadge,
        HlmButton,
        HlmCardImports,
        HlmCheckbox,
        HlmSkeleton,
        NgIcon,
        RouterLink,
        SelectComponent,
        TranslocoPipe
    ],
    templateUrl: "./months-page.component.html",
    providers: [
        provideIcons({
            lucideCalendarPlus,
            lucideChevronLeft,
            lucideChevronRight,
            lucideLayoutGrid,
            lucideRefreshCw,
            lucideSnowflake
        })
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-5" }
})
export class MonthsPageComponent {
    protected readonly readOnlyHousehold = inject(HouseholdContextService).isReadOnly;
    private readonly api = inject(Api);
    private readonly appConfig = inject(AppConfigService);
    private readonly clock = inject(Clock);
    private readonly households = inject(HouseholdContextService);
    private readonly language = inject(LanguageService);
    private readonly notifier = inject(Notifier);
    private readonly router = inject(Router);
    private readonly injector = inject(Injector);

    /** `?month=YYYY-MM` (bound by the router): the month to show instead of the default one. */
    public readonly month = input<string>();

    protected readonly months = householdResource(async (api, householdId) =>
        api.invoke(listBudgetMonths, { householdId })
    );
    protected readonly monthList = computed(() => (this.months.hasValue() ? this.months.value().months : []));

    /** The month shown: the requested one when it is generated, else the API's default. */
    protected readonly selectedMonth = computed((): Month | null => {
        const requested = this.month();
        const months = this.monthList();
        if (requested !== undefined && months.some((summary) => summary.month === requested)) {
            return requested;
        }
        return this.months.hasValue() ? this.months.value().defaultMonth : null;
    });

    protected readonly detail = resource({
        loader: async ({ params }) => this.api.invoke(getBudgetMonth, params),
        params: () => {
            const householdId = this.households.current()?.id;
            const month = this.selectedMonth();
            return householdId === undefined || month === null ? undefined : { householdId, month };
        }
    });

    protected readonly shown = computed(() => (this.detail.hasValue() ? this.detail.value() : null));
    protected readonly paychecks = computed(() => {
        const detail = this.shown();
        return detail === null ? [] : paycheckViews(detail);
    });
    protected readonly progress = computed(() => {
        const detail = this.shown();
        return detail === null ? null : budgetMonthProgress(detail);
    });
    protected readonly accounts = computed(() => {
        const detail = this.shown();
        return detail === null ? [] : accountSummaries(detail);
    });
    protected readonly fullyPaid = computed(() => {
        const detail = this.shown();
        return detail !== null && isFullyPaid(detail);
    });
    /** Ticking is off for an archived month and an archived household. */
    protected readonly locked = computed(() => this.readOnlyHousehold() || this.shown()?.status === "archived");

    protected readonly monthOptions = computed((): SelectOption[] => {
        const language = this.language.language();
        const { timeZone } = this.appConfig.config();
        return this.monthList()
            .toReversed()
            .map((summary) => ({
                label: formatDate(summary.month, MONTH_PATTERN, language, timeZone),
                value: summary.month
            }));
    });
    protected readonly previousMonth = computed(() => this.neighbour(-1));
    protected readonly nextMonth = computed(() => this.neighbour(1));

    /** The current and next months, when they are not generated yet (the only ones a click can generate here). */
    protected readonly generatable = computed((): Month[] => {
        if (!this.months.hasValue() || this.readOnlyHousehold()) {
            return [];
        }
        const generated = new Set(this.monthList().map((summary) => summary.month));
        const current = this.clock.currentMonth();
        if (!generated.has(current)) {
            return [current];
        }
        const next = this.clock.nextMonth();
        return generated.has(next) ? [] : [next];
    });

    protected readonly pendingFreeze = signal<PendingFreeze | null>(null);
    protected readonly freezing = signal(false);
    protected readonly confirmingRegenerate = signal(false);
    protected readonly generating = signal(false);
    protected readonly monthPattern = MONTH_PATTERN;

    private pendingUpdates = 0;
    /** A reload asked for while a tick was in flight, done once every tick is answered. */
    private reloadWanted = false;

    constructor() {
        inject(RealtimeService).watch({
            destroyRef: inject(DestroyRef),
            entities: ["budgetMonth", "budgetMonthLine"],
            reload: () => {
                this.months.reload();
                // A reload while a tick is in flight would undo it: it waits until every tick is answered.
                if (this.pendingUpdates === 0) {
                    this.detail.reload();
                } else {
                    this.reloadWanted = true;
                }
            }
        });
    }

    public async confirmFreeze(): Promise<void> {
        const pending = this.pendingFreeze();
        if (pending === null) {
            return;
        }
        this.freezing.set(true);
        const outcome = await this.update(pending.line, true, true);
        this.freezing.set(false);
        this.pendingFreeze.set(null);
        if (outcome !== "ticked") {
            this.showUnticked(pending.checkbox);
        }
    }

    public cancelFreeze(): void {
        this.pendingFreeze.set(null);
    }

    /** Generates a month that is not generated yet, then shows it. */
    public async generate(month: Month): Promise<void> {
        const householdId = this.households.current()?.id;
        if (householdId === undefined) {
            return;
        }
        this.generating.set(true);
        try {
            const detail = await this.api.invoke(generateBudgetMonth, { householdId, month });
            this.months.reload();
            await this.selectMonth(month);
            this.detail.set(detail);
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.generating.set(false);
        }
    }

    /** Generates the shown month again from the template (allowed while nothing is ticked). */
    public async regenerate(): Promise<void> {
        const detail = this.shown();
        if (detail === null) {
            return;
        }
        this.generating.set(true);
        try {
            this.detail.set(
                await this.api.invoke(generateBudgetMonth, { householdId: detail.householdId, month: detail.month })
            );
            this.months.reload();
            this.notifier.success("months.regenerated");
        } catch (error) {
            this.notifier.error(error);
        } finally {
            this.generating.set(false);
            this.confirmingRegenerate.set(false);
        }
    }

    public async selectMonth(month: string): Promise<void> {
        await this.router.navigate([], { queryParams: { month }, queryParamsHandling: "merge", replaceUrl: true });
    }

    /** Ticks or unticks a line in one click; the last line of a late month first asks to confirm the freeze. */
    public async toggle(line: BudgetMonthLine, paid: boolean, checkbox: ResettableCheckbox): Promise<void> {
        const detail = this.shown();
        if (detail === null || this.locked()) {
            this.showUnticked(checkbox, line.paid);
            return;
        }
        if (needsArchiveConfirmation(detail, line.id, paid)) {
            this.askFreeze(line, checkbox);
            return;
        }
        const outcome = await this.update(line, paid, false);
        if (outcome === "confirmationRequired") {
            this.askFreeze(line, checkbox);
        } else if (outcome === "failed") {
            this.showUnticked(checkbox, line.paid);
        }
    }

    /** Opens the freeze confirmation; the line shows unticked until it is confirmed. */
    private askFreeze(line: BudgetMonthLine, checkbox: ResettableCheckbox): void {
        this.showUnticked(checkbox);
        this.pendingFreeze.set({ checkbox, line });
    }

    /**
     * Puts back the state a checkbox shows after a click that did not change the line. The click already ticked it
     * inside the checkbox; resetting it in the same turn would not reach its inner state, so it is done once rendered.
     */
    private showUnticked(checkbox: ResettableCheckbox, paid = false): void {
        afterNextRender(
            () => {
                checkbox.writeValue(paid);
            },
            { injector: this.injector }
        );
    }

    /** Sends a tick (optimistic), undone when the API refuses it. */
    private async update(line: BudgetMonthLine, paid: boolean, confirmArchive: boolean): Promise<TickOutcome> {
        const detail = this.shown();
        if (detail === null) {
            return "failed";
        }
        this.detail.set(withLinePaid(detail, line.id, paid));
        this.pendingUpdates += 1;
        try {
            const updated: BudgetMonthDetail = await this.api.invoke(updateBudgetMonthLine, {
                body: confirmArchive ? { confirmArchive, paid } : { paid },
                householdId: detail.householdId,
                id: line.id,
                month: detail.month
            });
            if (this.shown()?.id === updated.id) {
                this.detail.set(updated);
            }
            if (updated.status !== detail.status) {
                this.months.reload();
            }
            return "ticked";
        } catch (error) {
            const current = this.shown();
            if (current !== null) {
                this.detail.set(withLinePaid(current, line.id, line.paid));
            }
            const apiError = toApiError(error);
            if (apiError.kind === "domain" && apiError.body.code === "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED") {
                return "confirmationRequired";
            }
            this.notifier.error(error);
            return "failed";
        } finally {
            this.pendingUpdates -= 1;
            if (this.pendingUpdates === 0 && this.reloadWanted) {
                this.reloadWanted = false;
                this.detail.reload();
            }
        }
    }

    private neighbour(offset: -1 | 1): Month | null {
        const months = this.monthList();
        const index = months.findIndex((summary) => summary.month === this.selectedMonth());
        return index === -1 ? null : (months[index + offset]?.month ?? null);
    }
}
