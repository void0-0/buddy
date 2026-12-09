import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    output,
    signal
} from "@angular/core";
import type { AutoBalanceDistribution, AutoBalanceTarget } from "@buddy/contracts";
import { TranslocoPipe } from "@jsverse/transloco";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowRight, lucideTriangleAlert } from "@ng-icons/lucide";
import { HlmButton } from "@spartan-ng/helm/button";
import { HlmDialogImports } from "@spartan-ng/helm/dialog";

import { BuddyAmountPipe } from "../../core/i18n/buddy-amount.pipe";
import { TemplateEditorStore } from "./template-editor-store.service";
import type { ProposedBalance } from "./template-editor-store.service";
import { buildTemplateGrid, mergeLines } from "./template-grid";

/** The auto-balance being prepared: what it balances, and the name of the line when it is one line. */
export interface AutoBalanceRequest {
    /** The expense of the line, when the target is one line. */
    readonly expenseName?: string;
    readonly target: AutoBalanceTarget;
}

/** The distributions offered, in order. */
const DISTRIBUTIONS: readonly AutoBalanceDistribution[] = ["prorata", "equal"];

/**
 * The auto-balance dialog: the options (the participants who keep their current share, and how the rest is split:
 * prorata of the planned incomes or in equal parts), then the proposal from the API — each balanced line's shares
 * before and after, and the lines it could not balance — then "Apply", which saves it. Nothing is saved before.
 */
@Component({
    selector: "buddy-auto-balance-dialog",
    imports: [BuddyAmountPipe, HlmButton, HlmDialogImports, NgIcon, TranslocoPipe],
    templateUrl: "./auto-balance-dialog.component.html",
    providers: [provideIcons({ lucideArrowRight, lucideTriangleAlert })],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AutoBalanceDialogComponent {
    protected readonly store = inject(TemplateEditorStore);

    /** What to balance; the dialog is open while it is set. */
    public readonly request = input<AutoBalanceRequest | null>(null);
    public readonly closed = output();

    protected readonly distributions = DISTRIBUTIONS;
    protected readonly state = computed(() => (this.request() === null ? "closed" : "open"));
    protected readonly distribution = linkedSignal<AutoBalanceRequest | null, AutoBalanceDistribution>({
        computation: () => "prorata",
        source: this.request
    });
    protected readonly kept = linkedSignal<AutoBalanceRequest | null, ReadonlySet<string>>({
        computation: () => new Set(),
        source: this.request
    });
    protected readonly proposal = linkedSignal<AutoBalanceRequest | null, ProposedBalance | null>({
        computation: () => null,
        source: this.request
    });
    protected readonly busy = signal(false);

    protected readonly participants = computed(() =>
        (this.store.loaded()?.participants ?? []).toSorted(
            (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
        )
    );

    /** The proposal as the grid would show it: each balanced line's shares, before and after. */
    protected readonly preview = computed(() => {
        const data = this.store.loaded();
        const proposal = this.proposal()?.proposal ?? null;
        if (data === null || proposal === null) {
            return null;
        }
        const before = buildTemplateGrid(data, this.store.lines());
        const after = buildTemplateGrid(
            data,
            mergeLines(data.template.lines, new Map(proposal.lines.map((line) => [line.id, line])))
        );
        const balanced = new Set(proposal.lines.map((line) => line.id));
        const names = new Map(before.lines.map((row) => [row.id, row.expenseName]));
        const participantNames = new Map(data.participants.map((participant) => [participant.id, participant.name]));
        return {
            issues: proposal.issues.map((issue) => ({
                code: issue.code,
                expense: names.get(issue.lineId) ?? "?",
                participant: issue.participantId === undefined ? "" : (participantNames.get(issue.participantId) ?? "?")
            })),
            lines: after.lines
                .filter((row) => balanced.has(row.id))
                .map((row) => ({
                    expenseName: row.expenseName,
                    id: row.id,
                    shares: row.participants.map((lineParticipant) => ({
                        after: lineParticipant.shareCents,
                        before:
                            before.lines
                                .find((candidate) => candidate.id === row.id)
                                ?.participants.find(
                                    (candidate) => candidate.participant.id === lineParticipant.participant.id
                                )?.shareCents ?? 0,
                        name: lineParticipant.participant.name
                    }))
                }))
        };
    });

    public async apply(): Promise<void> {
        const proposal = this.proposal();
        if (proposal === null) {
            return;
        }
        this.busy.set(true);
        const applied = await this.store.applyProposal(proposal);
        this.busy.set(false);
        if (applied) {
            this.closed.emit();
        }
    }

    /** Asks the API for the proposal with the chosen options. */
    public async propose(): Promise<void> {
        const request = this.request();
        if (request === null) {
            return;
        }
        this.busy.set(true);
        const proposal = await this.store.proposeAutoBalance({
            distribution: this.distribution(),
            keptParticipantIds: [...this.kept()],
            target: request.target
        });
        this.busy.set(false);
        if (proposal !== null) {
            this.proposal.set(proposal);
        }
    }

    protected back(): void {
        this.proposal.set(null);
    }

    protected cancel(): void {
        this.closed.emit();
    }

    protected onClosed(): void {
        if (this.request() !== null) {
            this.closed.emit();
        }
    }

    protected toggleKept(participantId: string, event: Event): void {
        const checked = event.target instanceof HTMLInputElement && event.target.checked;
        this.kept.update((kept) => {
            const next = new Set(kept);
            if (checked) {
                next.add(participantId);
            } else {
                next.delete(participantId);
            }
            return next;
        });
    }
}
