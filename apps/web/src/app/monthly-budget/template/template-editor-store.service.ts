import { computed, effect, inject, resource, Service, signal, untracked } from "@angular/core";
import {
    Api,
    getTemplate,
    listAccounts,
    listFixedExpenses,
    listIncomes,
    listParticipants,
    listVariableExpenses,
    proposeAutoBalance,
    updateTemplate
} from "@buddy/api-client";
import { validateTemplate } from "@buddy/budget-core";
import type { AutoBalanceOptions, AutoBalanceProposal, TemplateLineAmounts } from "@buddy/contracts";

import { toApiError } from "../../core/errors/api-error";
import { HouseholdContextService } from "../../core/households/household-context.service";
import { Notifier } from "../../core/notifications/notifier.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import {
    buildTemplateGrid,
    contributionKey,
    indexTemplateErrors,
    lineAmounts,
    mergeLines,
    monthlyBudgetState,
    shareKey,
    withContribution,
    withShare
} from "./template-grid";
import type { TemplateData } from "./template-grid";

/** How long the editor waits after the last typed amount before saving, in milliseconds. */
export const TEMPLATE_AUTOSAVE_DELAY_MS = 700;

/** An amount typed locally that the latest version of the template does not have (kept after a conflict). */
export interface KeptEntry {
    readonly amountCents: number;
    readonly expenseName: string;
    readonly incomeId?: string;
    readonly lineId: string;
    readonly occurrenceIndex?: number;
    readonly participantId?: string;
}

/** An auto-balance proposal, with the template version it was computed from (the version its `PUT` sends). */
export interface ProposedBalance {
    readonly baseVersion: number;
    readonly proposal: AutoBalanceProposal;
}

/** Where the autosave stands, for the status shown next to the title. */
export type TemplateSaveStatus = "conflict" | "failed" | "saved" | "saving" | "unsaved";

/** A cell typed locally: a participant's share, or a paycheck's contribution, of a line. */
export type TypedCell = Omit<KeptEntry, "expenseName">;

/**
 * The state of the template editor (one per editor page). Amounts typed in the grid apply locally at once — the
 * validation runs live with `@buddy/budget-core` and the effective rounding — and are saved together after a short
 * pause (`PUT /template` with the version that was read; only the edited lines). A stale version
 * (`TEMPLATE_VERSION_CONFLICT`) stops the autosave: the local amounts stay shown until the latest version is loaded,
 * then the ones it lacks stay listed ({@link keptEntries}) so they can be applied again. Auto-balance asks the API for a
 * proposal (the backend is the authority) and applies it with the same `PUT`, sending the version the proposal was
 * computed from. Pending edits likewise send the version they were typed on, so a change made elsewhere in between is
 * a conflict, never silently overwritten. Saves run one after the other. When another household becomes current, the
 * pending edits are saved to the household they were typed for, then the editor starts afresh.
 */
@Service({ autoProvided: false })
export class TemplateEditorStore {
    private readonly api = inject(Api);
    private readonly households = inject(HouseholdContextService);
    private readonly notifier = inject(Notifier);
    private readonly settings = inject(MonthlyBudgetSettings);
    private readonly conflictState = signal(false);
    private readonly edits = signal<ReadonlyMap<string, TemplateLineAmounts>>(new Map());
    private readonly failedState = signal(false);
    /** The cells typed since the last save, by cell key: what a conflict keeps listed. */
    private readonly typedCells = new Map<string, TypedCell>();
    private readonly keptCells = signal<ReadonlyMap<string, TypedCell>>(new Map());
    private readonly savingState = signal(false);
    private remoteChangeWaiting = false;
    private saveTimer: ReturnType<typeof setTimeout> | undefined;
    /** The saves, chained: each one starts once the previous one is over. */
    private saveChain: Promise<unknown> = Promise.resolve();
    /** The household and the template version the pending edits were typed on (`null` without pending edits). */
    private editBase: { readonly householdId: string; readonly version: number } | null = null;
    /** Incremented when another household becomes current: answers about the previous one are ignored. */
    private generation = 0;
    private householdId: string | undefined;

    /** Whether the template version this editor holds is stale (another session saved it meanwhile). */
    public readonly conflict = this.conflictState.asReadonly();

    /** The resources and the saved template of the current household. */
    public readonly data = resource({
        loader: async ({ params }) => loadTemplateData(this.api, params),
        params: () => this.households.current()?.id
    });

    /** The loaded data, or `null` before it is loaded. */
    public readonly loaded = computed((): TemplateData | null => (this.data.hasValue() ? this.data.value() : null));

    /** The local amounts the latest version lacks, after a conflict reload. */
    public readonly keptEntries = computed((): KeptEntry[] => {
        const data = this.loaded();
        const kept = this.keptCells();
        if (data === null || kept.size === 0) {
            return [];
        }
        return keptEntriesOf(data, [...kept.values()]);
    });

    /** The template lines as shown: the saved ones with the local edits. */
    public readonly lines = computed(() => {
        const data = this.loaded();
        return data === null ? [] : mergeLines(data.template.lines, this.edits());
    });

    public readonly grid = computed(() => {
        const data = this.loaded();
        return data === null ? null : buildTemplateGrid(data, this.lines());
    });

    /** The effective rounding every amount must follow. */
    public readonly rounding = this.settings.rounding;

    public readonly status = computed((): TemplateSaveStatus => {
        if (this.conflictState()) {
            return "conflict";
        }
        if (this.savingState()) {
            return "saving";
        }
        if (this.failedState()) {
            return "failed";
        }
        return this.edits().size > 0 ? "unsaved" : "saved";
    });

    /** The live validation errors of the template as shown, with the backend's rules. */
    public readonly validation = computed(() => {
        const data = this.loaded();
        return data === null ? [] : validateTemplate(monthlyBudgetState(data, this.lines()), this.rounding());
    });

    public readonly errors = computed(() => indexTemplateErrors(this.validation()));

    constructor() {
        effect(() => {
            const householdId = this.households.current()?.id;
            untracked(() => {
                this.onHouseholdChange(householdId);
            });
        });
    }

    /**
     * Applies the auto-balance proposal: the balanced lines replace their amounts. It sends the version the proposal was
     * computed from, so a change saved elsewhere since then is a conflict.
     */
    public async applyProposal(proposed: ProposedBalance): Promise<boolean> {
        const { baseVersion, proposal } = proposed;
        if (proposal.lines.length === 0) {
            return true;
        }
        return this.enqueue(async () => this.put(proposal.lines.map(lineAmounts), baseVersion));
    }

    /** Drops the amounts kept after a conflict. */
    public dismissKeptEntries(): void {
        this.keptCells.set(new Map());
    }

    /** Saves the pending edits now, after the saves already queued. */
    public async flush(): Promise<void> {
        clearTimeout(this.saveTimer);
        this.saveTimer = undefined;
        await this.enqueue(async () => {
            const base = this.editBase;
            if (this.edits().size === 0 || this.conflictState() || base === null) {
                return true;
            }
            return this.put([...this.edits().values()].map(lineAmounts), base.version);
        });
    }

    /**
     * Asks the API for an auto-balance proposal on the saved template (pending edits are saved first), with the version
     * it was computed from.
     */
    public async proposeAutoBalance(options: AutoBalanceOptions): Promise<ProposedBalance | null> {
        const householdId = this.households.current()?.id;
        if (householdId === undefined) {
            return null;
        }
        await this.flush();
        const baseVersion = this.loaded()?.template.version;
        if (this.conflictState() || baseVersion === undefined) {
            return null;
        }
        try {
            const proposal = await this.api.invoke(proposeAutoBalance, { body: options, householdId });
            return { baseVersion, proposal };
        } catch (error) {
            this.notifier.error(error);
            return null;
        }
    }

    /** Applies the kept amounts again on top of the latest version, and saves them. */
    public reapplyKeptEntries(): void {
        for (const entry of this.keptEntries()) {
            if (entry.participantId !== undefined) {
                this.setShare(entry.lineId, entry.participantId, entry.amountCents);
            } else if (entry.incomeId !== undefined && entry.occurrenceIndex !== undefined) {
                this.setContribution(entry.lineId, entry.incomeId, entry.occurrenceIndex, entry.amountCents);
            }
        }
        this.keptCells.set(new Map());
    }

    /**
     * Reloads after a change made elsewhere (realtime). While local edits are pending, the reload waits: the next save
     * either succeeds or reports the conflict.
     */
    public reload(): void {
        if (this.edits().size > 0 || this.savingState()) {
            this.remoteChangeWaiting = true;
            return;
        }
        this.data.reload();
    }

    /** Loads the latest version after a conflict; the local amounts it lacks stay listed. */
    public reloadLatest(): void {
        this.keptCells.set(new Map(this.typedCells));
        this.typedCells.clear();
        this.edits.set(new Map());
        this.editBase = null;
        this.conflictState.set(false);
        this.failedState.set(false);
        this.data.reload();
    }

    /** Retries a failed save. */
    public async retry(): Promise<void> {
        this.failedState.set(false);
        await this.flush();
    }

    public setContribution(lineId: string, incomeId: string, occurrenceIndex: number, amountCents: number): void {
        this.typedCells.set(contributionKey(lineId, incomeId, occurrenceIndex), {
            amountCents,
            incomeId,
            lineId,
            occurrenceIndex
        });
        this.edit(lineId, (line) => withContribution(line, incomeId, occurrenceIndex, amountCents));
    }

    public setShare(lineId: string, participantId: string, amountCents: number): void {
        this.typedCells.set(shareKey(lineId, participantId), { amountCents, lineId, participantId });
        this.edit(lineId, (line) => withShare(line, participantId, amountCents));
    }

    private afterSave(): void {
        if (this.conflictState() || this.failedState()) {
            return;
        }
        if (this.edits().size > 0) {
            this.scheduleSave();
        } else if (this.remoteChangeWaiting) {
            this.remoteChangeWaiting = false;
            this.data.reload();
        }
    }

    private forgetTypedCells(lineId: string): void {
        for (const [key, cell] of this.typedCells) {
            if (cell.lineId === lineId) {
                this.typedCells.delete(key);
            }
        }
    }

    private edit(lineId: string, change: (line: TemplateLineAmounts) => TemplateLineAmounts): void {
        const line = this.lines().find((candidate) => candidate.id === lineId);
        const data = this.loaded();
        if (line === undefined || data === null) {
            return;
        }
        // The first pending edit fixes the version the edits are saved against.
        this.editBase ??= { householdId: data.template.householdId, version: data.template.version };
        this.edits.update((edits) => new Map(edits).set(lineId, lineAmounts(change(line))));
        this.failedState.set(false);
        this.scheduleSave();
    }

    private onSaveError(error: unknown): void {
        const apiError = toApiError(error);
        switch (apiError.kind) {
            case "amountNotRounded": {
                // The rounding changed elsewhere: the amounts go back to the saved ones (the typed ones stay listed),
                // and the next amounts typed are rounded to the new step.
                this.notifier.error(error);
                this.settings.reload();
                this.reloadLatest();
                return;
            }
            case "templateUpdateInvalid": {
                // The template changed shape meanwhile (a line or an income was deleted): start again from it.
                this.notifier.error(error);
                this.reloadLatest();
                return;
            }
            case "templateVersionConflict": {
                this.conflictState.set(true);
                return;
            }
            case "accountInUse":
            case "domain":
            case "network":
            case "templateInvalid":
            case "unknown":
            case "validation": {
                this.failedState.set(true);
                this.notifier.error(error);
            }
        }
    }

    /** Runs a save once the previous ones are over. */
    private async enqueue(save: () => Promise<boolean>): Promise<boolean> {
        const run = this.saveChain.then(save, save);
        this.saveChain = run.catch(() => undefined);
        return run;
    }

    /** Discards the editor state (another household became current). */
    private resetState(): void {
        clearTimeout(this.saveTimer);
        this.saveTimer = undefined;
        this.generation += 1;
        this.edits.set(new Map());
        this.typedCells.clear();
        this.keptCells.set(new Map());
        this.conflictState.set(false);
        this.failedState.set(false);
        this.editBase = null;
        this.remoteChangeWaiting = false;
    }

    /**
     * Another household became current: the pending edits are saved to the household they were typed for (with their
     * version, so a change made there meanwhile is refused), then the editor starts afresh.
     */
    private onHouseholdChange(householdId: string | undefined): void {
        const previous = this.householdId;
        this.householdId = householdId;
        if (previous === undefined || previous === householdId) {
            return;
        }
        const base = this.editBase;
        const lines = [...this.edits().values()].map(lineAmounts);
        if (base !== null && lines.length > 0 && !this.conflictState()) {
            void this.enqueue(async () => {
                try {
                    await this.api.invoke(updateTemplate, {
                        body: { lines, version: base.version },
                        householdId: base.householdId
                    });
                } catch (error) {
                    this.notifier.error(error);
                }
                return true;
            });
        }
        this.resetState();
    }

    /** Saves lines against a template version; returns whether they were saved. */
    private async put(lines: readonly TemplateLineAmounts[], version: number): Promise<boolean> {
        const data = this.loaded();
        if (data === null) {
            return false;
        }
        const generation = this.generation;
        const sent = new Map(this.edits());
        this.savingState.set(true);
        try {
            const template = await this.api.invoke(updateTemplate, {
                body: { lines: [...lines], version },
                householdId: data.template.householdId
            });
            if (generation !== this.generation) {
                return false;
            }
            this.data.update((current) => (current === undefined ? current : { ...current, template }));
            // Edits typed while the request was in flight stay pending; the saved ones are dropped.
            this.edits.update((edits) => {
                const next = new Map(edits);
                for (const [lineId, edit] of sent) {
                    if (next.get(lineId) === edit) {
                        next.delete(lineId);
                        this.forgetTypedCells(lineId);
                    }
                }
                return next;
            });
            // Edits still pending were typed on this save's result.
            this.editBase =
                this.edits().size > 0 ? { householdId: template.householdId, version: template.version } : null;
            return true;
        } catch (error) {
            if (generation === this.generation) {
                this.onSaveError(error);
            }
            return false;
        } finally {
            this.savingState.set(false);
            if (generation === this.generation) {
                this.afterSave();
            }
        }
    }

    private scheduleSave(): void {
        clearTimeout(this.saveTimer);
        if (this.conflictState()) {
            return;
        }
        this.saveTimer = setTimeout(() => {
            this.saveTimer = undefined;
            void this.flush();
        }, TEMPLATE_AUTOSAVE_DELAY_MS);
    }
}

/** The kept cells whose amount the saved template does not have, named after their line. */
function keptEntriesOf(data: TemplateData, cells: readonly TypedCell[]): KeptEntry[] {
    const grid = buildTemplateGrid(data, data.template.lines);
    return cells.flatMap((cell): KeptEntry[] => {
        const row = grid.lines.find((candidate) => candidate.id === cell.lineId);
        if (row === undefined) {
            return [];
        }
        let savedCents: number | undefined;
        if (cell.participantId !== undefined) {
            savedCents = row.participants.find(
                (candidate) => candidate.participant.id === cell.participantId
            )?.shareCents;
        } else {
            savedCents = row.participants
                .flatMap((candidate) => candidate.contributions)
                .find(
                    (candidate) =>
                        candidate.column.incomeId === cell.incomeId &&
                        candidate.column.occurrenceIndex === cell.occurrenceIndex
                )?.amountCents;
        }
        return savedCents === undefined || savedCents === cell.amountCents
            ? []
            : [{ ...cell, expenseName: row.expenseName }];
    });
}

/** Loads everything the editor reads, in one go, so the grid never mixes two versions of the resources. */
async function loadTemplateData(api: Api, householdId: string): Promise<TemplateData> {
    const [participants, incomes, fixedExpenses, variableExpenses, accounts, template] = await Promise.all([
        api.invoke(listParticipants, { householdId }),
        api.invoke(listIncomes, { householdId }),
        api.invoke(listFixedExpenses, { householdId }),
        api.invoke(listVariableExpenses, { householdId }),
        api.invoke(listAccounts, { householdId }),
        api.invoke(getTemplate, { householdId })
    ]);
    return { accounts, fixedExpenses, incomes, participants, template, variableExpenses };
}
