import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { generateBudgetMonth, getBudgetMonth, listBudgetMonths, updateBudgetMonthLine } from "@buddy/api-client";
import type { BudgetMonthDetail, BudgetMonthLine, BudgetMonthListResponse } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import {
    createFakeHouseholdContext,
    provideFakeHouseholdContext,
    TEST_HOUSEHOLD
} from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import type { FakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { Clock } from "../../core/time/clock.service";
import { MonthsPageComponent } from "./months-page.component";

function line(id: string, amountCents: number, paid = false): BudgetMonthLine {
    return {
        accountName: "Joint",
        amountCents,
        dueDate: null,
        expenseName: `Expense ${id}`,
        id,
        paid,
        paidAt: null,
        sortOrder: 0
    };
}

function detail(overrides: Partial<BudgetMonthDetail> = {}): BudgetMonthDetail {
    return {
        archivedAt: null,
        canRegenerate: false,
        generatedAt: "2026-03-01T05:00:00.000Z",
        householdId: TEST_HOUSEHOLD.id,
        id: "0193f5a0-0000-7000-8000-000000000301",
        month: "2026-03",
        paychecks: [
            {
                amountCents: 200_000,
                date: "2026-03-01",
                id: "p1",
                incomeName: "Salary",
                isSurplus: false,
                lines: [line("a", 30_000, true), line("b", 8000)],
                participantName: "Alex",
                sortOrder: 0
            },
            {
                amountCents: 150_000,
                date: "2026-03-27",
                id: "p2",
                incomeName: "Pay",
                isSurplus: true,
                lines: [],
                participantName: "Sam",
                sortOrder: 1
            }
        ],
        status: "open",
        ...overrides
    };
}

function listing(month: BudgetMonthDetail): BudgetMonthListResponse {
    return {
        defaultMonth: month.month,
        months: [
            {
                archivedAt: month.archivedAt,
                generatedAt: month.generatedAt,
                id: month.id,
                lineCount: 2,
                month: month.month,
                paidLineCount: 1,
                status: month.status
            }
        ]
    };
}

/** Lets the resources load, then renders. */
async function settle(fixture: ComponentFixture<MonthsPageComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
    await fixture.whenStable();
}

describe("the Months page", () => {
    let api: FakeApi;
    let month: BudgetMonthDetail;
    let households: FakeHouseholdContext;
    let realtime: FakeRealtime;

    beforeEach(() => {
        api = createFakeApi();
        month = detail();
        households = createFakeHouseholdContext();
        realtime = createFakeRealtime();
        api.handlers.set(listBudgetMonths, () => listing(month));
        api.handlers.set(getBudgetMonth, () => month);
        api.handlers.set(updateBudgetMonthLine, (params) => {
            const { body, id } = params as { body: { paid: boolean }; id: string };
            month = {
                ...month,
                paychecks: month.paychecks.map((paycheck) => ({
                    ...paycheck,
                    lines: paycheck.lines.map((item) => (item.id === id ? { ...item, paid: body.paid } : item))
                }))
            };
            return month;
        });
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                provideFakeRealtime(realtime),
                {
                    provide: Clock,
                    useValue: {
                        currentMonth: () => "2026-03",
                        nextMonth: () => "2026-04",
                        today: () => TZDate.tz("America/Toronto", 2026, 2, 10)
                    }
                },
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(): Promise<ComponentFixture<MonthsPageComponent>> {
        const fixture = TestBed.createComponent(MonthsPageComponent);
        await settle(fixture);
        return fixture;
    }

    function texts(fixture: ComponentFixture<MonthsPageComponent>, selector: string): string[] {
        return [...(fixture.nativeElement as HTMLElement).querySelectorAll(selector)].map((element) =>
            element.textContent.replaceAll(/\s+/gu, " ").trim()
        );
    }

    function checkboxes(fixture: ComponentFixture<MonthsPageComponent>): HTMLButtonElement[] {
        return [
            ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button[role="checkbox"]')
        ];
    }

    it("groups the transfers by paycheck, with the allocation, the surplus, the progress and the accounts", async () => {
        expect.hasAssertions();

        const fixture = await render();

        expect(texts(fixture, '[data-testid="paycheck-allocation"]')).toStrictEqual([
            "allocated $380.00 · left $1,620.00"
        ]);
        expect(texts(fixture, '[data-testid="paycheck-surplus"]')).toStrictEqual(["Surplus — no transfer planned"]);
        expect(texts(fixture, '[data-testid="month-progress"] p')[0]).toBe(
            "1 of 2 transfers done · $300.00 of $380.00"
        );
        expect(texts(fixture, '[data-testid="month-accounts"] li')).toStrictEqual(["Joint $300.00 of $380.00"]);
    });

    it("ticks a line in one click, optimistically", async () => {
        expect.hasAssertions();

        const fixture = await render();
        checkboxes(fixture)[1]?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateBudgetMonthLine, {
            body: { paid: true },
            householdId: TEST_HOUSEHOLD.id,
            id: "b",
            month: "2026-03"
        });
        expect(checkboxes(fixture).map((box) => box.getAttribute("aria-checked"))).toStrictEqual(["true", "true"]);
        expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="month-celebrate"]')).not.toBeNull();
    });

    it("asks to confirm the freeze on the last line of a late month: Cancel leaves it unticked", async () => {
        expect.hasAssertions();

        month = detail({ status: "late" });
        const fixture = await render();
        checkboxes(fixture)[1]?.click();
        await settle(fixture);

        expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain("Freeze this month?");

        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]')?.click();
        await settle(fixture);

        expect(api.invoke).not.toHaveBeenCalledWith(updateBudgetMonthLine, expect.anything());
        expect(checkboxes(fixture)[1]?.getAttribute("aria-checked")).toBe("false");
    });

    it("ticks and archives the late month in one request when the freeze is confirmed", async () => {
        expect.hasAssertions();

        month = detail({ status: "late" });
        const fixture = await render();
        checkboxes(fixture)[1]?.click();
        await settle(fixture);
        api.handlers.set(updateBudgetMonthLine, () => ({
            ...month,
            archivedAt: "2026-04-02T12:00:00.000Z",
            paychecks: month.paychecks.map((paycheck) => ({
                ...paycheck,
                lines: paycheck.lines.map((item) => ({ ...item, paid: true }))
            })),
            status: "archived"
        }));
        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateBudgetMonthLine, {
            body: { confirmArchive: true, paid: true },
            householdId: TEST_HOUSEHOLD.id,
            id: "b",
            month: "2026-03"
        });
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="month-archived-badge"]')
        ).not.toBeNull();
        expect(checkboxes(fixture).every((box) => box.disabled)).toBe(true);
    });

    it("opens the freeze confirmation when the API asks for it", async () => {
        expect.hasAssertions();

        const fixture = await render();
        api.handlers.set(updateBudgetMonthLine, () =>
            apiFailure(
                new HttpErrorResponse({
                    error: { code: "BUDGET_MONTH_ARCHIVE_CONFIRMATION_REQUIRED", message: "confirm" },
                    status: 409
                })
            )
        );
        checkboxes(fixture)[1]?.click();
        await settle(fixture);

        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
        expect(checkboxes(fixture)[1]?.getAttribute("aria-checked")).toBe("false");
    });

    it("keeps an archived month and an archived household read-only", async () => {
        expect.hasAssertions();

        month = detail({ archivedAt: "2026-04-01T04:00:00.000Z", canRegenerate: false, status: "archived" });
        const archived = await render();

        expect(checkboxes(archived).every((box) => box.disabled)).toBe(true);

        month = detail({ canRegenerate: true });
        households.current.set({ ...TEST_HOUSEHOLD, archivedAt: "2026-04-01T04:00:00.000Z" });
        const readOnly = await render();

        expect(checkboxes(readOnly).every((box) => box.disabled)).toBe(true);
        expect((readOnly.nativeElement as HTMLElement).querySelector('[data-testid="regenerate"]')).toBeNull();
    });

    it("offers to regenerate only while nothing is ticked, after a confirmation", async () => {
        expect.hasAssertions();

        month = detail({ canRegenerate: true });
        api.handlers.set(generateBudgetMonth, () => month);
        const fixture = await render();
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="regenerate"]')?.click();
        await settle(fixture);
        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(generateBudgetMonth, {
            householdId: TEST_HOUSEHOLD.id,
            month: "2026-03"
        });

        month = detail({ canRegenerate: false });
        const ticked = await render();

        expect((ticked.nativeElement as HTMLElement).querySelector('[data-testid="regenerate"]')).toBeNull();
    });

    it("offers to generate the next month once the current one exists", async () => {
        expect.hasAssertions();

        const fixture = await render();

        expect(texts(fixture, '[data-testid^="generate-"]')).toStrictEqual(["Generate April 2026"]);
    });

    it("reloads after a change made elsewhere once the tick in flight is answered, never during it", async () => {
        expect.hasAssertions();

        const fixture = await render();
        let answer: (value: BudgetMonthDetail) => void = () => undefined;
        api.handlers.set(
            updateBudgetMonthLine,
            async () =>
                new Promise<BudgetMonthDetail>((resolve) => {
                    answer = resolve;
                })
        );
        const reads = (): number => api.invoke.mock.calls.filter(([fn]) => fn === getBudgetMonth).length;
        checkboxes(fixture)[1]?.click();
        await settle(fixture);
        const before = reads();
        realtime.emit("budgetMonthLine");
        await settle(fixture);

        expect(reads()).toBe(before);

        answer(month);
        await settle(fixture);

        expect(reads()).toBe(before + 1);
    });
});
