import { HttpErrorResponse } from "@angular/common/http";
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { createIncome, listIncomes, listParticipants, updateIncome } from "@buddy/api-client";
import type { AmountRounding } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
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

    it("saves 0 when an amount is emptied, and shows it as an empty input with the zero placeholder", async () => {
        expect.hasAssertions();

        const fixture = await render();
        await typeAmount(fixture, "");

        expect(api.invoke).toHaveBeenCalledWith(updateIncome, {
            body: { amountCents: 0 },
            householdId: IDS.household,
            id: IDS.salary
        });
        expect(amountInput(fixture).value).toBe("");
        expect(amountInput(fixture).placeholder).toBe("0.00");
    });

    it("adds an income without an amount at 0", async () => {
        expect.hasAssertions();

        api.handlers.set(createIncome, (params) => ({
            ...SALARY,
            ...(params as { body: object }).body,
            id: "0193f5a0-0000-7000-8000-0000000000d9"
        }));
        const fixture = await render();
        const row = required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>(
                `[data-testid="income-add-${IDS.alex}"]`
            ),
            "quick-add row"
        );
        const name = required(row.querySelector<HTMLInputElement>(`#new-income-${IDS.alex}-name`), "name input");
        name.value = "Bonus";
        name.dispatchEvent(new Event("input"));
        row.dispatchEvent(new Event("submit"));
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(createIncome, {
            body: { amountCents: 0, name: "Bonus", participantId: IDS.alex, schedule: { kind: "first" } },
            householdId: IDS.household
        });
    });

    it("rounds a typed amount down to the rounding before saving it, with a note", async () => {
        expect.hasAssertions();

        rounding.set("multipleOf5");
        const fixture = await render();
        await typeAmount(fixture, "2103");

        expect(api.invoke).toHaveBeenCalledWith(updateIncome, {
            body: { amountCents: 210_000 },
            householdId: IDS.household,
            id: IDS.salary
        });
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="amount-rounded"]')?.textContent
        ).toContain("Rounded from $2,103.00 to $2,100.00");
    });

    it("puts the amount back, shows the error and reloads the settings when the rounding changed elsewhere", async () => {
        expect.hasAssertions();

        const refusal = new HttpErrorResponse({
            error: {
                amountCents: 200_300,
                code: "AMOUNT_NOT_ROUNDED",
                direction: "floor",
                message: "not rounded",
                rounding: "dollar",
                suggestedCents: 200_000
            },
            status: 422
        });
        // The answer comes after a network round trip, once the optimistic amount is shown.
        api.handlers.set(
            updateIncome,
            async () =>
                new Promise((_resolve, reject) => {
                    setTimeout(() => {
                        // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- the HTTP client rejects with HttpErrorResponse
                        reject(refusal);
                    }, 5);
                })
        );
        const fixture = await render();
        await typeAmount(fixture, "2003");
        await settle(fixture);

        expect(reloadSettings).toHaveBeenCalledTimes(1);
        expect(amountInput(fixture).value).toBe("2,000.00");
        expect(
            (fixture.nativeElement as HTMLElement).querySelector(
                `[data-testid="incomes-${IDS.alex}"] [data-testid="income-row"]`
            )?.textContent
        ).toContain("This amount doesn't follow the rounding rule of your budget.");
    });
});
