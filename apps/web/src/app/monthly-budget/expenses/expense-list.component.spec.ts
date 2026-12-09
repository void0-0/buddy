import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { createFixedExpense, listFixedExpenses, updateFixedExpense } from "@buddy/api-client";
import type { AmountRounding } from "@buddy/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { IDS, JOINT, RENT } from "../../../testing/monthly-budget-fixtures";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../../core/notifications/notifier.service";
import { MonthlyBudgetSettings } from "../shared/monthly-budget-settings.service";
import { ExpenseListComponent } from "./expense-list.component";

async function settle(fixture: ComponentFixture<ExpenseListComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

describe("the expense list", () => {
    let api: FakeApi;

    beforeEach(() => {
        api = createFakeApi();
        api.handlers.set(listFixedExpenses, () => [RENT]);
        api.handlers.set(updateFixedExpense, (params) => ({ ...RENT, ...(params as { body: object }).body }));
        api.handlers.set(createFixedExpense, (params) => ({
            ...RENT,
            ...(params as { body: object }).body,
            id: "0193f5a0-0000-7000-8000-0000000000e9"
        }));
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(api),
                provideFakeHouseholdContext(createFakeHouseholdContext()),
                provideFakeRealtime(createFakeRealtime()),
                {
                    provide: MonthlyBudgetSettings,
                    useValue: { reload: vi.fn<() => void>(), rounding: signal<AmountRounding>("exact") }
                },
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    async function render(): Promise<ComponentFixture<ExpenseListComponent>> {
        const fixture = TestBed.createComponent(ExpenseListComponent);
        fixture.componentRef.setInput("accounts", [JOINT]);
        fixture.componentRef.setInput("kind", "fixed");
        await settle(fixture);
        return fixture;
    }

    it("labels the fields of a row, the required ones with an asterisk", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const row = required(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="expense-row"]'),
            "expense row"
        );
        const labels = [...row.querySelectorAll<HTMLLabelElement>("label")].map((label) => [
            label.textContent.trim(),
            label.dataset["required"] === "true"
        ]);

        expect(labels).toStrictEqual([
            ["Expense name", true],
            ["Amount", false],
            ["Account", true],
            ["Due day", true]
        ]);
        expect(row.querySelector("buddy-amount-input input")?.getAttribute("aria-label")).toBe("Amount of Rent");
    });

    it("saves 0 when the amount of a row is emptied", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const input = required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
                '[data-testid="expense-row"] buddy-amount-input input'
            ),
            "amount input"
        );
        input.value = "";
        input.dispatchEvent(new Event("input"));
        input.dispatchEvent(new Event("blur"));
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateFixedExpense, {
            body: { amountCents: 0 },
            householdId: IDS.household,
            id: IDS.rent
        });
        expect(input.value).toBe("");
    });

    it("adds an expense without an amount at 0", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const form = required(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>('[data-testid="fixed-expense-add"]'),
            "quick-add row"
        );
        const name = required(form.querySelector<HTMLInputElement>("#new-fixed-expense-name"), "name input");
        name.value = "Phone";
        name.dispatchEvent(new Event("input"));
        form.dispatchEvent(new Event("submit"));
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(createFixedExpense, {
            body: { accountId: IDS.account, amountCents: 0, dueDay: { day: 1, kind: "day" }, name: "Phone" },
            householdId: IDS.household
        });
    });
});
