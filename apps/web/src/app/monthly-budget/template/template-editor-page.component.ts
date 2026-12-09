import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import type { TemplateValidationError } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import {
    lucideCheck,
    lucideCircleAlert,
    lucideCircleCheck,
    lucideReceipt,
    lucideRefreshCw,
    lucideScale,
    lucideTriangleAlert,
    lucideUsers
} from "@ng-icons/lucide";
import { HlmBadge } from "@spartan-ng/helm/badge";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmCardImports } from "@spartan-ng/helm/card";
import { HlmSkeleton } from "@spartan-ng/helm/skeleton";

import { AmountInputComponent } from "../../core/amount-input/amount-input.component";
import { AppConfigService } from "../../core/app-config/app-config.service";
import { BudouComponent } from "../../core/budou/budou.component";
import { EmptyStateComponent } from "../../core/empty-state/empty-state.component";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { formatAmount } from "../../core/i18n/format-amount";
import { LanguageService } from "../../core/i18n/language.service";
import { RealtimeService } from "../../core/realtime/realtime.service";
import { ordinalDay } from "../shared/day-labels";
import { AutoBalanceDialogComponent } from "./auto-balance-dialog.component";
import type { AutoBalanceRequest } from "./auto-balance-dialog.component";
import { TemplateEditorStore } from "./template-editor-store.service";
import type { KeptEntry } from "./template-editor-store.service";
import { templateErrorMessage } from "./template-errors";
import type { TemplateErrorMessage } from "./template-errors";
import { contributionKey, occurrenceKey, shareKey } from "./template-grid";
import type { LineRow, PaycheckColumn } from "./template-grid";

/**
 * The template editor: one card per expense line, in template order, with each participant's share and the amounts
 * taken from each of their paychecks, typed in place and saved automatically. The validation of `@buddy/budget-core`
 * runs live and points at the faulty line, cell or paycheck. Auto-balance drafts one line or the whole template. On
 * phones the participants of a line stack; from `md` up they sit side by side.
 */
@Component({
    selector: "buddy-template-editor-page",
    imports: [
        AmountInputComponent,
        AutoBalanceDialogComponent,
        BudouComponent,
        BuddyAmountPipe,
        EmptyStateComponent,
        HlmBadge,
        HlmButton,
        HlmCardImports,
        HlmSkeleton,
        NgIcon,
        RouterLink,
        TranslocoPipe
    ],
    templateUrl: "./template-editor-page.component.html",
    providers: [
        TemplateEditorStore,
        provideIcons({
            lucideCheck,
            lucideCircleAlert,
            lucideCircleCheck,
            lucideReceipt,
            lucideRefreshCw,
            lucideScale,
            lucideTriangleAlert,
            lucideUsers
        })
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "flex flex-col gap-5" }
})
export class TemplateEditorPageComponent {
    protected readonly store = inject(TemplateEditorStore);
    protected readonly readOnly = inject(HouseholdContextService).isReadOnly;
    private readonly appConfig = inject(AppConfigService);
    private readonly language = inject(LanguageService);

    protected readonly autoBalance = signal<AutoBalanceRequest | null>(null);

    /** Formats an amount for a message, in the active language and the instance currency. */
    private readonly formatter = computed(() => {
        const language = this.language.language();
        const { currency } = this.appConfig.config();
        return (cents: number): string => formatAmount(cents, language, currency);
    });

    /** The errors with no line or paycheck to sit next to, as messages. */
    protected readonly generalMessages = computed(() => this.messages(this.store.errors().general));

    /** The paychecks overview: each planned paycheck, how much of it the lines take, and its over-allocation. */
    protected readonly paychecks = computed(() =>
        (this.store.grid()?.paychecks ?? []).map((column) => ({
            ...column,
            errors: this.messages(
                this.store.errors().paychecks.get(occurrenceKey(column.incomeId, column.occurrenceIndex)) ?? []
            ),
            participantName:
                this.store.loaded()?.participants.find((participant) => participant.id === column.participantId)
                    ?.name ?? ""
        }))
    );

    protected readonly isEmpty = computed(() => {
        const data = this.store.loaded();
        return data !== null && data.fixedExpenses.length + data.variableExpenses.length === 0;
    });

    protected readonly hasNoParticipants = computed(() => this.store.loaded()?.participants.length === 0);

    constructor() {
        const destroyRef = inject(DestroyRef);
        inject(RealtimeService).watch({
            destroyRef,
            entities: ["template", "income", "fixedExpense", "variableExpense", "participant", "account"],
            reload: () => {
                this.store.reload();
            }
        });
        destroyRef.onDestroy(() => {
            void this.store.flush();
        });
    }

    protected cellInvalid(key: string): boolean {
        return this.store.errors().cells.has(key);
    }

    protected contributionCell(lineId: string, column: PaycheckColumn): string {
        return contributionKey(lineId, column.incomeId, column.occurrenceIndex);
    }

    /** What a kept entry was about: a participant's share, or a paycheck's contribution, of a line. */
    protected keptEntryLabel(entry: KeptEntry): TemplateErrorMessage {
        const data = this.store.loaded();
        if (entry.participantId !== undefined) {
            const name = data?.participants.find((participant) => participant.id === entry.participantId)?.name ?? "?";
            return { key: "template.kept.share", params: { expense: entry.expenseName, participant: name } };
        }
        const income = data?.incomes.find((candidate) => candidate.id === entry.incomeId)?.name ?? "?";
        return {
            key: "template.kept.contribution",
            params: { expense: entry.expenseName, income, paycheck: (entry.occurrenceIndex ?? 0) + 1 }
        };
    }

    protected lineMessages(row: LineRow): TemplateErrorMessage[] {
        return this.messages(this.store.errors().lines.get(row.id) ?? []);
    }

    protected openAutoBalance(row?: LineRow): void {
        this.autoBalance.set(
            row === undefined
                ? { target: { kind: "template" } }
                : { expenseName: row.expenseName, target: { kind: "line", lineId: row.id } }
        );
    }

    protected ordinal(day: number): string {
        return ordinalDay(day, this.language.language());
    }

    protected shareCell(lineId: string, participantId: string): string {
        return shareKey(lineId, participantId);
    }

    private messages(errors: readonly TemplateValidationError[]): TemplateErrorMessage[] {
        const data = this.store.loaded();
        if (data === null) {
            return [];
        }
        const format = this.formatter();
        return errors.map((error) => templateErrorMessage(error, data, format));
    }
}
