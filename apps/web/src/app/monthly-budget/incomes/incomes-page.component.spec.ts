import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { listIncomes, listParticipants, updateIncome } from "@buddy/api-client";
import type { AmountRounding } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFailure, createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { ALEX, IDS, PAY, SALARY, SAM } from "../../../testing/monthly-budget-fixtures";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { Clock } from "../../core/time/clock.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { IncomesPageComponent } from "./incomes-page.component";

async function settle(fixture: ComponentFixture<IncomesPageComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

describe("the incomes page", () => {
    let api: FakeApi;
    let rounding: ReturnType<typeof signal<AmountRounding>>;
    let reloadSettings: ReturnType<typeof vi.fn<() => void>>;

    beforeEach(() => {
        api = createFakeApi();
        rounding = signal<AmountRounding>("exact");
        reloadSettings = vi.fn<() => void>();
        api.handlers.set(listParticipants, () => [SAM, ALEX]);
        api.handlers.set(listIncomes, () => [SALARY, PAY]);
        api.handlers.set(updateIncome, (params) => ({ ...SALARY, ...(params as { body: object }).body }));
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                provideFakeHouseholdContext(createFakeHouseholdContext()),
                provideFakeRealtime(createFakeRealtime()),
                {
                    provide: Clock,
                    useValue: { currentMonth: () => "2026-03", today: () => TZDate.tz("America/Toronto", 2026, 2, 10) }
                },
                { provide: MonthlyBudgetSettings, useValue: { reload: reloadSettings, rounding } },
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    async function render(): Promise<ComponentFixture<IncomesPageComponent>> {
        const fixture = TestBed.createComponent(IncomesPageComponent);
        await settle(fixture);
        return fixture;
    }

    function amountInput(fixture: ComponentFixture<IncomesPageComponent>): HTMLInputElement {
        const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
            `[data-testid="incomes-${IDS.alex}"] [data-testid="income-row"] buddy-amount-input input`
        );
        if (input === null) {
            throw new Error("No amount input");
        }
        return input;
    }

    async function typeAmount(fixture: ComponentFixture<IncomesPageComponent>, text: string): Promise<void> {
        const input = amountInput(fixture);
        input.value = text;
        input.dispatchEvent(new Event("input"));
        input.dispatchEvent(new Event("blur"));
        await settle(fixture);
    }

    it("groups the incomes by participant with each monthly total, a biweekly income counting two paychecks", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const totals = [
            ...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="incomes-monthly-total"]')
        ].map((total) => total.textContent.trim());

        expect(totals).toStrictEqual(["$2,000.00", "$3,000.00"]);
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="incomes-household-total"]')?.textContent
        ).toContain("$5,000.00");
    });

    it("saves a changed amount in place", async () => {
        expect.hasAssertions();

        const fixture = await render();
        await typeAmount(fixture, "2100");

        expect(api.invoke).toHaveBeenCalledWith(updateIncome, {
            body: { amountCents: 210_000 },
            householdId: IDS.household,
            id: IDS.salary
        });
    });

    it("does not save an amount that breaks the rounding, and proposes it rounded down", async () => {
        expect.hasAssertions();

        rounding.set("multipleOf5");
        const fixture = await render();
        await typeAmount(fixture, "2003");

        expect(api.invoke).not.toHaveBeenCalledWith(updateIncome, expect.anything());
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="amount-suggestion"]')?.textContent
        ).toContain("Use $2,000.00");
    });

    it("maps AMOUNT_NOT_ROUNDED to the suggestion when the rounding changed elsewhere", async () => {
        expect.hasAssertions();

        api.handlers.set(updateIncome, () =>
            apiFailure(
                new HttpErrorResponse({
                    error: {
                        amountCents: 200_300,
                        code: "AMOUNT_NOT_ROUNDED",
                        direction: "floor",
                        message: "not rounded",
                        rounding: "dollar",
                        suggestedCents: 200_000
                    },
                    status: 422
                })
            )
        );
        const fixture = await render();
        await typeAmount(fixture, "2003");

        expect(reloadSettings).toHaveBeenCalledTimes(1);
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="amount-suggestion"]')?.textContent
        ).toContain("Use $2,000.00");
    });
});
