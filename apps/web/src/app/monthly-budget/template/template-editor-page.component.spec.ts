import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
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
import type { AmountRounding } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import {
    ALEX,
    GROCERIES,
    IDS,
    JOINT,
    PAY,
    RENT,
    SALARY,
    SAM,
    templateData
} from "../../../testing/monthly-budget-fixtures";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { TemplateEditorPageComponent } from "./template-editor-page.component";
import { TEMPLATE_AUTOSAVE_DELAY_MS } from "./template-editor-store.service";
import { templateErrorMessage } from "./template-errors";

const HOUSEHOLD = { archivedAt: null, id: IDS.household, name: "Maple" };

async function settle(fixture: ComponentFixture<TemplateEditorPageComponent>): Promise<void> {
    // The zoneless scheduler runs on (faked) timers: advance them rather than waiting for stability.
    for (let round = 0; round < 4; round += 1) {
        await vi.advanceTimersByTimeAsync(20);
        fixture.detectChanges();
    }
}

describe("the template editor page", () => {
    let api: FakeApi;
    let households: FakeHouseholdContext;
    let rounding: ReturnType<typeof signal<AmountRounding>>;

    beforeEach(() => {
        vi.useFakeTimers();
        api = createFakeApi();
        households = createFakeHouseholdContext(HOUSEHOLD);
        rounding = signal<AmountRounding>("exact");
        const data = templateData();
        api.handlers.set(listParticipants, () => [SAM, ALEX]);
        api.handlers.set(listIncomes, () => [SALARY, PAY]);
        api.handlers.set(listFixedExpenses, () => [RENT]);
        api.handlers.set(listVariableExpenses, () => [GROCERIES]);
        api.handlers.set(listAccounts, () => [JOINT]);
        api.handlers.set(getTemplate, () => data.template);
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                provideFakeRealtime(createFakeRealtime()),
                { provide: MonthlyBudgetSettings, useValue: { reload: vi.fn<() => void>(), rounding } },
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = "";
    });

    async function render(): Promise<ComponentFixture<TemplateEditorPageComponent>> {
        const fixture = TestBed.createComponent(TemplateEditorPageComponent);
        await settle(fixture);
        return fixture;
    }

    function lineCard(fixture: ComponentFixture<TemplateEditorPageComponent>, lineId: string): HTMLElement {
        const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-line-id="${lineId}"]`);
        if (card === null) {
            throw new Error(`No line ${lineId}`);
        }
        return card;
    }

    async function typeIn(
        fixture: ComponentFixture<TemplateEditorPageComponent>,
        id: string,
        text: string
    ): Promise<void> {
        const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[id="${id}"]`);
        if (input === null) {
            throw new Error(`No input ${id}`);
        }
        input.value = text;
        input.dispatchEvent(new Event("input"));
        input.dispatchEvent(new Event("blur"));
        await settle(fixture);
    }

    it("shows the live validation errors on the faulty line, with their amounts", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const groceriesErrors = lineCard(fixture, IDS.groceriesLine).querySelector(
            '[data-testid="template-line-errors"]'
        );

        expect(lineCard(fixture, IDS.rentLine).querySelector('[data-testid="template-line-errors"]')).toBeNull();
        expect(groceriesErrors?.textContent.trim()).toBe(
            "The shares add up to $0.00, the expense is $400.00 ($400.00 apart)."
        );
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="template-invalid"]')?.textContent
        ).toContain("1 thing(s) to fix");
    });

    it("balances a line as amounts are typed, and saves them after a pause", async () => {
        expect.hasAssertions();

        api.handlers.set(updateTemplate, () => templateData(undefined, 4).template);
        const fixture = await render();
        const host = fixture.nativeElement as HTMLElement;
        await typeIn(fixture, `share:${IDS.groceriesLine}:${IDS.alex}`, "400");
        await typeIn(fixture, `contribution:${IDS.groceriesLine}:${IDS.salary}#0`, "400");

        expect(host.querySelector('[data-testid="template-valid"]')).not.toBeNull();
        expect(host.querySelector('[data-testid="template-status"]')?.textContent.trim()).toBe("Unsaved changes");

        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(
            updateTemplate,
            expect.objectContaining({ householdId: IDS.household })
        );
    });

    it("offers to load the latest version on a conflict, then lists the amounts that were not saved", async () => {
        expect.hasAssertions();

        api.handlers.set(updateTemplate, () =>
            apiFailure(
                new HttpErrorResponse({
                    error: { code: "TEMPLATE_VERSION_CONFLICT", currentVersion: 4, message: "stale" },
                    status: 409
                })
            )
        );
        const fixture = await render();
        await typeIn(fixture, `share:${IDS.groceriesLine}:${IDS.sam}`, "150");
        await vi.advanceTimersByTimeAsync(TEMPLATE_AUTOSAVE_DELAY_MS);
        await settle(fixture);
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('[data-testid="template-conflict"]')).not.toBeNull();

        host.querySelector<HTMLButtonElement>('[data-testid="template-conflict"] button')?.click();
        await settle(fixture);
        const kept = [...host.querySelectorAll('[data-testid="template-kept"] li span')].map((span) =>
            span.textContent.trim()
        );

        expect(host.querySelector('[data-testid="template-conflict"]')).toBeNull();
        expect(kept).toStrictEqual(["Groceries: share of Sam", "$150.00"]);
    });

    it("shows a share at 0 as an empty cell with the zero placeholder, the participant as label", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const card = lineCard(fixture, IDS.groceriesLine);
        const share = card.querySelector<HTMLInputElement>(`[id="share:${IDS.groceriesLine}:${IDS.alex}"]`);

        expect(share?.value).toBe("");
        expect(share?.placeholder).toBe("0.00");
        expect(share?.getAttribute("aria-label")).toBe("Alex, for Groceries");
        expect(card.querySelector(`label[for="share:${IDS.groceriesLine}:${IDS.alex}"]`)?.textContent.trim()).toBe(
            "Alex"
        );
    });

    it("shows a contribution at 0 as an empty cell, labelled with its income and paycheck", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const card = lineCard(fixture, IDS.groceriesLine);
        const payCell = card.querySelector<HTMLInputElement>(`[id="contribution:${IDS.groceriesLine}:${IDS.pay}#1"]`);

        expect(payCell?.value).toBe("");
        expect(
            card.querySelector(`label[for="contribution:${IDS.groceriesLine}:${IDS.pay}#1"]`)?.textContent.trim()
        ).toBe("Pay (paycheck 2)");
    });

    it("reads an emptied share as 0", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const id = `share:${IDS.rentLine}:${IDS.alex}`;
        await typeIn(fixture, id, "");

        expect(lineCard(fixture, IDS.rentLine).querySelector<HTMLInputElement>(`[id="${id}"]`)?.value).toBe("");
        expect(lineCard(fixture, IDS.rentLine).querySelector('[data-testid="template-line-errors"]')).not.toBeNull();
    });

    it("rounds a typed share up to the effective rounding, with a note next to its cell", async () => {
        expect.hasAssertions();

        rounding.set("dollar");
        const fixture = await render();
        await typeIn(fixture, `share:${IDS.groceriesLine}:${IDS.alex}`, "100.50");
        const note = lineCard(fixture, IDS.groceriesLine).querySelector('[data-testid="amount-rounded"]');

        expect(note?.textContent).toContain("Rounded from $100.50 to $101.00");
        expect(
            lineCard(fixture, IDS.groceriesLine).querySelector<HTMLInputElement>(
                `[id="share:${IDS.groceriesLine}:${IDS.alex}"]`
            )?.value
        ).toBe("101.00");
    });

    it("disables the grid and hides auto-balance while the household is archived", async () => {
        expect.hasAssertions();

        households.current.set({ ...HOUSEHOLD, archivedAt: "2026-01-01T00:00:00.000Z" });
        const fixture = await render();
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector('[data-testid="auto-balance-all"]')).toBeNull();
        expect([...host.querySelectorAll("input")].every((input) => input.disabled)).toBe(true);
    });

    it("drafts the template with auto-balance: options, then the proposal, then applying it", async () => {
        expect.hasAssertions();

        const proposal = {
            issues: [{ code: "AUTO_BALANCE_NO_PLANNED_INCOME" as const, lineId: IDS.rentLine }],
            lines: [
                {
                    contributions: [{ amountCents: 40_000, incomeId: IDS.salary, occurrenceIndex: 0 }],
                    id: IDS.groceriesLine,
                    shares: [{ amountCents: 40_000, participantId: IDS.alex }]
                }
            ]
        };
        api.handlers.set(proposeAutoBalance, () => proposal);
        api.handlers.set(updateTemplate, () => templateData(undefined, 4).template);
        const fixture = await render();
        (fixture.nativeElement as HTMLElement)
            .querySelector<HTMLButtonElement>('[data-testid="auto-balance-all"]')
            ?.click();
        await settle(fixture);
        document.querySelector<HTMLButtonElement>('[data-testid="auto-balance-propose"]')?.click();
        await settle(fixture);
        const preview = document
            .querySelector('[data-testid="auto-balance-preview"]')
            ?.textContent.replaceAll(/\s+/gu, " ");

        expect(api.invoke).toHaveBeenCalledWith(proposeAutoBalance, {
            body: { distribution: "prorata", keptParticipantIds: [], target: { kind: "template" } },
            householdId: IDS.household
        });
        expect(preview).toContain("Groceries");
        expect(document.querySelector('[data-testid="auto-balance-issues"]')?.textContent).toContain(
            "Rent: the people to split between have no income."
        );

        document.querySelector<HTMLButtonElement>('[data-testid="auto-balance-apply"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateTemplate, {
            body: { lines: proposal.lines, version: 3 },
            householdId: IDS.household
        });
    });

    it("words each validation error with the names it is about", () => {
        expect.hasAssertions();

        const format = (cents: number): string => `${cents} cents`;

        expect(
            templateErrorMessage(
                {
                    allocatedCents: 250_000,
                    code: "TEMPLATE_PAYCHECK_OVERALLOCATED",
                    incomeId: IDS.salary,
                    occurrenceIndex: 0,
                    paycheckCents: 200_000
                },
                templateData(),
                format
            )
        ).toStrictEqual({
            key: "template.errors.TEMPLATE_PAYCHECK_OVERALLOCATED",
            params: { allocated: "250000 cents", income: "Salary", paycheck: "200000 cents" }
        });
        expect(
            templateErrorMessage(
                { code: "TEMPLATE_MISSING_LINE", expenseId: IDS.groceries, expenseKind: "variable" },
                templateData(),
                format
            )
        ).toStrictEqual({ key: "template.errors.TEMPLATE_MISSING_LINE", params: { expense: "Groceries" } });
    });
});
