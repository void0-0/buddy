import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import {
    getTemplate,
    listAccounts,
    listFixedExpenses,
    listIncomes,
    listParticipants,
    listVariableExpenses,
    proposeAutoBalance,
    updateTemplate
} from "@buddy/api-client";
import type { AmountRounding, TemplateLine, TemplateResponse, UpdateTemplateRequest } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import {
    ALEX,
    BALANCED_RENT_LINE,
    EMPTY_GROCERIES_LINE,
    GROCERIES,
    IDS,
    JOINT,
    PAY,
    RENT,
    SALARY,
    SAM
} from "../../../testing/monthly-budget-fixtures";
import { Notifier } from "../../core/notifications/notifier.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { TEMPLATE_AUTOSAVE_DELAY_MS, TemplateEditorStore } from "./template-editor-store.service";

const HOUSEHOLD = { archivedAt: null, id: IDS.household, name: "Maple" };

/** Lets the resources load and the effects run. */
async function settle(): Promise<void> {
    for (let round = 0; round < 4; round += 1) {
        TestBed.tick();
        await vi.advanceTimersByTimeAsync(0);
    }
}

function conflict(currentVersion: number): HttpErrorResponse {
    return new HttpErrorResponse({
        error: { code: "TEMPLATE_VERSION_CONFLICT", currentVersion, message: "stale" },
        status: 409
    });
}

describe("the template editor store", () => {
    let api: FakeApi;
    let saved: TemplateResponse;
    let puts: UpdateTemplateRequest[];
    let rounding: ReturnType<typeof signal<AmountRounding>>;
    let notifyError: ReturnType<typeof vi.fn<(error: unknown) => void>>;
    let reloadSettings: ReturnType<typeof vi.fn<() => void>>;
    let households: FakeHouseholdContext;

    beforeEach(() => {
        vi.useFakeTimers();
        api = createFakeApi();
        puts = [];
        saved = {
            householdId: IDS.household,
            lines: [BALANCED_RENT_LINE, EMPTY_GROCERIES_LINE],
            validation: [],
            version: 3
        };
        api.handlers.set(listParticipants, () => [SAM, ALEX]);
        api.handlers.set(listIncomes, () => [SALARY, PAY]);
        api.handlers.set(listFixedExpenses, () => [RENT]);
        api.handlers.set(listVariableExpenses, () => [GROCERIES]);
        api.handlers.set(listAccounts, () => [JOINT]);
        api.handlers.set(getTemplate, () => saved);
        api.handlers.set(updateTemplate, (params) => {
            const { body } = params as { body: UpdateTemplateRequest };
            puts.push(body);
            const byId = new Map(body.lines.map((line) => [line.id, line]));
            saved = {
                ...saved,
                lines: saved.lines.map((line): TemplateLine => ({ ...line, ...(byId.get(line.id) ?? {}) })),
                version: saved.version + 1
            };
            return saved;
        });
        rounding = signal<AmountRounding>("exact");
        notifyError = vi.fn<(error: unknown) => void>();
        reloadSettings = vi.fn<() => void>();
        households = createFakeHouseholdContext(HOUSEHOLD);
        TestBed.configureTestingModule({
            providers: [
                TemplateEditorStore,
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                { provide: MonthlyBudgetSettings, useValue: { reload: reloadSettings, rounding } },
                { provide: Notifier, useValue: { error: notifyError, success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    async function loadedStore(): Promise<TemplateEditorStore> {
        const store = TestBed.inject(TemplateEditorStore);
        await settle();
        return store;
    }

    it("validates the shown template live, with the effective rounding", async () => {
        expect.hasAssertions();

        const store = await loadedStore();

        expect(store.validation().map((error) => error.code)).toStrictEqual(["TEMPLATE_LINE_SHARES_MISMATCH"]);

        store.setShare(IDS.groceriesLine, IDS.alex, 40_000);
        store.setContribution(IDS.groceriesLine, IDS.salary, 0, 40_000);

        expect(store.validation()).toStrictEqual([]);

        rounding.set("multipleOf5");
        store.setShare(IDS.groceriesLine, IDS.alex, 40_001);

        expect(store.validation().map((error) => error.code)).toContain("AMOUNT_NOT_ROUNDED");
        expect(store.errors().invalidLineIds.has(IDS.groceriesLine)).toBe(true);
    });

    it("saves the edited lines together after a pause, with the version that was read", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        store.setShare(IDS.groceriesLine, IDS.alex, 20_000);
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS / 2);
        store.setShare(IDS.groceriesLine, IDS.sam, 20_000);

        expect(store.status()).toBe("unsaved");
        expect(puts).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(puts).toStrictEqual([
            {
                lines: [
                    {
                        contributions: [],
                        id: IDS.groceriesLine,
                        shares: [
                            { amountCents: 20_000, participantId: IDS.alex },
                            { amountCents: 20_000, participantId: IDS.sam }
                        ]
                    }
                ],
                version: 3
            }
        ]);
        expect(store.status()).toBe("saved");
        expect(store.loaded()?.template.version).toBe(4);
    });

    it("stops the autosave on a version conflict and keeps the typed amounts listed after reloading", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        api.handlers.set(updateTemplate, () => apiFailure(conflict(4)));
        store.setShare(IDS.groceriesLine, IDS.alex, 30_000);
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(store.status()).toBe("conflict");
        expect(store.grid()?.lines[1]?.participants[0]?.shareCents).toBe(30_000);

        saved = { ...saved, version: 4 };
        store.reloadLatest();
        await settle();

        expect(store.keptEntries()).toStrictEqual([
            { amountCents: 30_000, expenseName: "Groceries", lineId: IDS.groceriesLine, participantId: IDS.alex }
        ]);
        expect(store.grid()?.lines[1]?.participants[0]?.shareCents).toBe(0);
        expect(store.status()).toBe("saved");
    });

    it("applies the kept amounts again on the latest version", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        api.handlers.set(updateTemplate, () => apiFailure(conflict(4)));
        store.setShare(IDS.groceriesLine, IDS.alex, 30_000);
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();
        saved = { ...saved, version: 4 };
        store.reloadLatest();
        await settle();
        api.handlers.set(updateTemplate, (params) => {
            puts.push((params as { body: UpdateTemplateRequest }).body);
            return { ...saved, version: 5 };
        });
        store.reapplyKeptEntries();
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(store.keptEntries()).toStrictEqual([]);
        expect(puts.at(-1)?.version).toBe(4);
        expect(puts.at(-1)?.lines[0]?.shares).toStrictEqual([{ amountCents: 30_000, participantId: IDS.alex }]);
    });

    it("waits for the pending edits before reloading after a change made elsewhere", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        const reads = api.invoke.mock.calls.filter(([fn]) => fn === getTemplate).length;
        store.setShare(IDS.groceriesLine, IDS.alex, 10_000);
        store.reload();
        await settle();

        expect(api.invoke.mock.calls.filter(([fn]) => fn === getTemplate)).toHaveLength(reads);

        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(api.invoke.mock.calls.filter(([fn]) => fn === getTemplate)).toHaveLength(reads + 1);
    });

    it("saves the pending edits before asking for an auto-balance proposal, then applies it", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        const proposal = {
            issues: [],
            lines: [
                {
                    contributions: [{ amountCents: 40_000, incomeId: IDS.salary, occurrenceIndex: 0 }],
                    id: IDS.groceriesLine,
                    shares: [{ amountCents: 40_000, participantId: IDS.alex }]
                }
            ]
        };
        api.handlers.set(proposeAutoBalance, () => proposal);
        store.setShare(IDS.rentLine, IDS.alex, 50_000);
        store.setShare(IDS.rentLine, IDS.alex, 60_000);
        const options = {
            distribution: "prorata" as const,
            keptParticipantIds: [IDS.sam],
            target: { kind: "template" as const }
        };

        const proposed = await store.proposeAutoBalance(options);

        expect(proposed).toStrictEqual({ baseVersion: 4, proposal });
        expect(puts).toHaveLength(1);
        expect(api.invoke).toHaveBeenCalledWith(proposeAutoBalance, { body: options, householdId: IDS.household });

        await expect(store.applyProposal(required(proposed, "proposal"))).resolves.toBe(true);
        expect(puts.at(-1)).toStrictEqual({ lines: proposal.lines, version: 4 });
    });

    it("puts the saved amounts back and reloads the settings when the rounding changed elsewhere", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        api.handlers.set(updateTemplate, () =>
            apiFailure(
                new HttpErrorResponse({
                    error: {
                        amountCents: 10_050,
                        code: "AMOUNT_NOT_ROUNDED",
                        direction: "ceil",
                        message: "not rounded",
                        rounding: "dollar",
                        suggestedCents: 10_100
                    },
                    status: 422
                })
            )
        );
        store.setShare(IDS.groceriesLine, IDS.alex, 10_050);
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(notifyError).toHaveBeenCalledTimes(1);
        expect(reloadSettings).toHaveBeenCalledTimes(1);
        expect(store.status()).toBe("saved");
        expect(store.grid()?.lines[1]?.participants[0]?.shareCents).toBe(0);
        expect(store.keptEntries()).toStrictEqual([
            { amountCents: 10_050, expenseName: "Groceries", lineId: IDS.groceriesLine, participantId: IDS.alex }
        ]);
    });

    it("keeps the edits and offers a retry when a save fails for another reason", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        api.handlers.set(updateTemplate, () => apiFailure(new HttpErrorResponse({ status: 0 })));
        store.setShare(IDS.groceriesLine, IDS.alex, 10_000);
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(store.status()).toBe("failed");
        expect(notifyError).toHaveBeenCalledTimes(1);
        expect(store.grid()?.lines[1]?.participants[0]?.shareCents).toBe(10_000);
    });

    it("applies a proposal with the version it was computed from, so a change saved since is a conflict", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        const proposal = { issues: [], lines: [{ contributions: [], id: IDS.groceriesLine, shares: [] }] };
        api.handlers.set(proposeAutoBalance, () => proposal);
        const proposed = required(
            await store.proposeAutoBalance({
                distribution: "equal",
                keptParticipantIds: [],
                target: { kind: "template" }
            }),
            "proposal"
        );
        saved = { ...saved, version: 7 };
        store.data.reload();
        await settle();
        await store.applyProposal(proposed);

        expect(proposed.baseVersion).toBe(3);
        expect(puts.at(-1)?.version).toBe(3);
    });

    it("saves the pending edits against the version they were typed on, even when the template reloads", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        store.setShare(IDS.groceriesLine, IDS.alex, 10_000);
        saved = { ...saved, version: 8 };
        store.data.reload();
        await settle();
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle();

        expect(puts.map((put) => put.version)).toStrictEqual([3]);
    });

    it("never sends the same edits twice when saves are asked for at once", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        store.setShare(IDS.groceriesLine, IDS.alex, 10_000);
        await Promise.all([store.flush(), store.flush(), store.flush()]);
        await settle();

        expect(puts).toHaveLength(1);
        expect(store.status()).toBe("saved");
    });

    it("saves the pending edits to their household, then starts afresh on another one", async () => {
        expect.hasAssertions();

        const store = await loadedStore();
        store.setShare(IDS.groceriesLine, IDS.alex, 10_000);
        const other = "0193f5a0-0000-7000-8000-0000000000a9";
        households.current.set({ archivedAt: null, id: other, name: "Cottage" });
        await settle();
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS * 2);
        await settle();
        const updates = api.invoke.mock.calls.filter(([fn]) => fn === updateTemplate).map(([, params]) => params);

        expect(updates).toStrictEqual([
            {
                body: {
                    lines: [
                        {
                            contributions: [],
                            id: IDS.groceriesLine,
                            shares: [{ amountCents: 10_000, participantId: IDS.alex }]
                        }
                    ],
                    version: 3
                },
                householdId: IDS.household
            }
        ]);
        expect(store.status()).toBe("saved");
        expect(store.keptEntries()).toStrictEqual([]);
    });
});
