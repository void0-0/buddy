import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { getSettings, previewRoundingImpact, updateSettings } from "@buddy/api-client";
import type { RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../notifications/notifier.service";
import { impactItemLabel } from "./rounding-impact-item";
import { RoundingSettingComponent } from "./rounding-setting.component";

const HOUSEHOLD_ID = "0193f5a0-0000-7000-8000-0000000000a1";
const LINE_ID = "0193f5a0-0000-7000-8000-0000000000f1";
const INCOME_ID = "0193f5a0-0000-7000-8000-0000000000d1";

const IMPACT: RoundingImpactResponse = {
    households: [
        {
            householdId: HOUSEHOLD_ID,
            householdName: "Maple",
            impact: {
                directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
                items: [
                    {
                        amountCents: 123_456,
                        direction: "floor",
                        expenseName: null,
                        incomeName: "Salary",
                        participantName: "Alex",
                        suggestedCents: 123_000,
                        target: { incomeId: INCOME_ID, kind: "income" }
                    }
                ],
                rounding: "multipleOf5",
                templateWillBeInvalid: true
            }
        }
    ],
    rounding: "multipleOf5"
};

/** Lets the resources load, then renders. */
async function settle(fixture: ComponentFixture<RoundingSettingComponent>): Promise<void> {
    await fixture.whenStable();
    await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
    await fixture.whenStable();
}

describe("the rounding setting", () => {
    let api: FakeApi;
    let layers: Record<string, SettingsResponse>;

    beforeEach(() => {
        api = createFakeApi();
        layers = {
            app: { effective: { amountRounding: "dollar" }, scope: "app", values: { amountRounding: "dollar" } },
            "module:monthly-budget": {
                effective: { amountRounding: "dollar" },
                scope: "module:monthly-budget",
                values: {}
            }
        };
        api.handlers.set(getSettings, (params) => layers[(params as { scope: string }).scope]);
        api.handlers.set(previewRoundingImpact, () => IMPACT);
        api.handlers.set(updateSettings, (params) => {
            const { body, scope } = params as { body: { values: { amountRounding: string | null } }; scope: string };
            return { ...layers[scope], values: body.values.amountRounding === null ? {} : body.values };
        });
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(api),
                provideFakeRealtime(createFakeRealtime()),
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(scope: string, inheritable: boolean): Promise<ComponentFixture<RoundingSettingComponent>> {
        const fixture = TestBed.createComponent(RoundingSettingComponent);
        fixture.componentRef.setInput("scope", scope);
        fixture.componentRef.setInput("inheritable", inheritable);
        await settle(fixture);
        return fixture;
    }

    function choose(fixture: ComponentFixture<RoundingSettingComponent>, value: string): void {
        const radio = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`input[value="${value}"]`);
        radio?.click();
    }

    it("shows the stored choice, and what inheriting means", async () => {
        expect.hasAssertions();

        const fixture = await render("module:monthly-budget", true);
        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelector<HTMLInputElement>('input[value="inherit"]')?.checked).toBe(true);
        expect(host.querySelector('[data-testid="rounding-option-inherit"]')?.textContent).toContain(
            "Same as the app (currently: Whole dollar)"
        );
    });

    it("describes the effects before saving, then saves on confirmation", async () => {
        expect.hasAssertions();

        const fixture = await render("module:monthly-budget", true);
        choose(fixture, "multipleOf5");
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(previewRoundingImpact, {
            body: { amountRounding: "multipleOf5" },
            scope: "module:monthly-budget"
        });
        expect(document.querySelector('[data-testid="rounding-rules"]')?.textContent).toContain(
            "Incomes: multiple of $5.00, rounded down"
        );
        expect(document.querySelector('[data-testid="rounding-template-invalid"]')).not.toBeNull();
        expect(api.invoke).not.toHaveBeenCalledWith(updateSettings, expect.anything());

        document.querySelector<HTMLButtonElement>('[data-testid="rounding-impact-confirm"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateSettings, {
            body: { values: { amountRounding: "multipleOf5" } },
            scope: "module:monthly-budget"
        });
    });

    it("stores nothing for 'inherit from the app', and keeps the stored choice when cancelled", async () => {
        expect.hasAssertions();

        layers["module:monthly-budget"] = {
            ...layers["module:monthly-budget"],
            values: { amountRounding: "exact" }
        } as SettingsResponse;
        const fixture = await render("module:monthly-budget", true);
        await fixture.componentInstance.choose("inherit");

        expect(api.invoke).toHaveBeenCalledWith(previewRoundingImpact, {
            body: { amountRounding: null },
            scope: "module:monthly-budget"
        });

        fixture.componentInstance.cancel();
        await settle(fixture);

        expect(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[value="exact"]')?.checked
        ).toBe(true);
        expect(api.invoke).not.toHaveBeenCalledWith(updateSettings, expect.anything());
    });

    it("names each amount an impact is about", () => {
        expect.hasAssertions();

        const item = required(IMPACT.households[0]?.impact.items[0], "impact item");

        expect(impactItemLabel(item)).toStrictEqual({
            key: "rounding.impact.items.income",
            params: { income: "Salary", participant: "Alex" }
        });
        expect(
            impactItemLabel({
                ...item,
                expenseName: "Rent",
                target: { incomeId: INCOME_ID, kind: "contribution", lineId: LINE_ID, occurrenceIndex: 1 }
            })
        ).toStrictEqual({
            key: "rounding.impact.items.contribution",
            params: { expense: "Rent", income: "Salary", participant: "Alex", paycheck: 2 }
        });
    });
});
