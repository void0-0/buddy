import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import {
    getAppSettings,
    getHouseholdModuleSettings,
    getHouseholdSettings,
    previewAppRoundingImpact,
    previewHouseholdModuleRoundingImpact,
    previewHouseholdRoundingImpact,
    updateAppSettings,
    updateHouseholdModuleSettings,
    updateHouseholdSettings
} from "@buddy/api-client";
import type { AmountRounding, RoundingImpactResponse, SettingsResponse } from "@buddy/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import {
    createFakeHouseholdContext,
    provideFakeHouseholdContext,
    TEST_HOUSEHOLD
} from "../../../testing/fake-household-context";
import type { FakeHouseholdContext } from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { Notifier } from "../notifications/notifier.service";
import { impactItemLabel } from "./rounding-impact-item";
import { RoundingSettingComponent } from "./rounding-setting.component";
import type { SettingsLayerRef } from "./rounding-setting.component";

const HOUSEHOLD_ID = TEST_HOUSEHOLD.id;
const LINE_ID = "0193f5a0-0000-7000-8000-0000000000f1";
const INCOME_ID = "0193f5a0-0000-7000-8000-0000000000d1";
const MODULE_LAYER: SettingsLayerRef = { kind: "householdModule", moduleId: "monthly-budget" };

const IMPACT: RoundingImpactResponse = {
    households: [
        {
            effectiveBefore: "dollar",
            householdId: HOUSEHOLD_ID,
            householdName: "Maple",
            impact: {
                changes: [
                    {
                        afterCents: 123_000,
                        beforeCents: 123_456,
                        direction: "floor",
                        expenseName: null,
                        incomeName: "Salary",
                        participantName: "Alex",
                        target: { incomeId: INCOME_ID, kind: "income" }
                    }
                ],
                directions: { contribution: "ceil", expense: "ceil", income: "floor", share: "ceil" },
                newErrors: [
                    {
                        allocatedCents: 125_000,
                        code: "TEMPLATE_PAYCHECK_OVERALLOCATED",
                        incomeId: INCOME_ID,
                        occurrenceIndex: 0,
                        paycheckCents: 123_000
                    }
                ],
                rounding: "multipleOf5",
                templateWillBeInvalid: true
            }
        }
    ],
    rounding: "multipleOf5"
};

function settings(
    scope: string,
    values: SettingsResponse["values"],
    inherited: AmountRounding = "dollar"
): SettingsResponse {
    return {
        effective: { amountRounding: values.amountRounding ?? inherited },
        inherited: { amountRounding: inherited },
        scope,
        values
    };
}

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
    let households: FakeHouseholdContext;

    beforeEach(() => {
        api = createFakeApi();
        households = createFakeHouseholdContext();
        api.handlers.set(getAppSettings, () => settings("app", { amountRounding: "dollar" }, "exact"));
        api.handlers.set(getHouseholdSettings, () => settings(`household:${HOUSEHOLD_ID}`, {}));
        api.handlers.set(getHouseholdModuleSettings, () =>
            settings(`household:${HOUSEHOLD_ID}:module:monthly-budget`, {})
        );
        for (const preview of [
            previewAppRoundingImpact,
            previewHouseholdRoundingImpact,
            previewHouseholdModuleRoundingImpact
        ]) {
            api.handlers.set(preview, () => IMPACT);
        }
        for (const update of [updateAppSettings, updateHouseholdSettings, updateHouseholdModuleSettings]) {
            api.handlers.set(update, (params) => {
                const { body } = params as { body: { values: { amountRounding: "multipleOf5" | null } } };
                return settings("x", body.values.amountRounding === null ? {} : { amountRounding: "multipleOf5" });
            });
        }
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                provideFakeRealtime(createFakeRealtime()),
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(layer: SettingsLayerRef): Promise<ComponentFixture<RoundingSettingComponent>> {
        const fixture = TestBed.createComponent(RoundingSettingComponent);
        fixture.componentRef.setInput("layer", layer);
        await settle(fixture);
        return fixture;
    }

    function choose(fixture: ComponentFixture<RoundingSettingComponent>, value: string): void {
        const radio = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`input[value="${value}"]`);
        radio?.click();
    }

    it("offers no inheriting on the app layer", async () => {
        expect.hasAssertions();

        const fixture = await render({ kind: "app" });
        const host = fixture.nativeElement as HTMLElement;

        expect(api.invoke).toHaveBeenCalledWith(getAppSettings, {});
        expect(host.querySelector('[data-testid="rounding-option-inherit"]')).toBeNull();
        expect(host.querySelector<HTMLInputElement>('input[value="dollar"]')?.checked).toBe(true);
    });

    it("lets the household layer inherit from the app, saying what that currently gives", async () => {
        expect.hasAssertions();

        const fixture = await render({ kind: "household" });
        const host = fixture.nativeElement as HTMLElement;

        expect(api.invoke).toHaveBeenCalledWith(getHouseholdSettings, { householdId: HOUSEHOLD_ID });
        expect(host.querySelector<HTMLInputElement>('input[value="inherit"]')?.checked).toBe(true);
        expect(host.querySelector('[data-testid="rounding-option-inherit"]')?.textContent).toContain(
            "Same as the app (currently: Whole dollar)"
        );
    });

    it("lets the module layer inherit from the household", async () => {
        expect.hasAssertions();

        const fixture = await render(MODULE_LAYER);

        expect(api.invoke).toHaveBeenCalledWith(getHouseholdModuleSettings, {
            householdId: HOUSEHOLD_ID,
            moduleId: "monthly-budget"
        });
        expect(
            (fixture.nativeElement as HTMLElement).querySelector('[data-testid="rounding-option-inherit"]')?.textContent
        ).toContain("Same as the household (currently: Whole dollar)");
    });

    it("describes the rounding before saving: the rules, the rounded amounts and the new problems", async () => {
        expect.hasAssertions();

        const fixture = await render(MODULE_LAYER);
        choose(fixture, "multipleOf5");
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(previewHouseholdModuleRoundingImpact, {
            body: { amountRounding: "multipleOf5" },
            householdId: HOUSEHOLD_ID,
            moduleId: "monthly-budget"
        });
        expect(document.querySelector('[data-testid="rounding-rules"]')?.textContent).toContain(
            "Incomes: multiple of $5.00, rounded down"
        );
        expect(document.querySelector('[data-testid="rounding-changes"]')?.textContent).toContain(
            "$1,234.56 → $1,230.00"
        );
        expect(document.querySelector('[data-testid="rounding-new-errors"]')?.textContent).toContain("Salary");
        expect(document.querySelector('[data-testid="rounding-template-invalid"]')).not.toBeNull();
    });

    it("saves the previewed rounding only once confirmed", async () => {
        expect.hasAssertions();

        const fixture = await render(MODULE_LAYER);
        choose(fixture, "multipleOf5");
        await settle(fixture);

        expect(api.invoke).not.toHaveBeenCalledWith(updateHouseholdModuleSettings, expect.anything());

        document.querySelector<HTMLButtonElement>('[data-testid="rounding-impact-confirm"]')?.click();
        await settle(fixture);

        expect(api.invoke).toHaveBeenCalledWith(updateHouseholdModuleSettings, {
            body: { values: { amountRounding: "multipleOf5" } },
            householdId: HOUSEHOLD_ID,
            moduleId: "monthly-budget"
        });
    });

    it("previews and saves the app layer through the app routes", async () => {
        expect.hasAssertions();

        const fixture = await render({ kind: "app" });
        await fixture.componentInstance.choose("multipleOf5");
        await fixture.componentInstance.save();

        expect(api.invoke).toHaveBeenCalledWith(previewAppRoundingImpact, { body: { amountRounding: "multipleOf5" } });
        expect(api.invoke).toHaveBeenCalledWith(updateAppSettings, {
            body: { values: { amountRounding: "multipleOf5" } }
        });
    });

    it("stores nothing for 'inherit', and keeps the stored choice when cancelled", async () => {
        expect.hasAssertions();

        api.handlers.set(getHouseholdSettings, () =>
            settings(`household:${HOUSEHOLD_ID}`, { amountRounding: "exact" })
        );
        const fixture = await render({ kind: "household" });
        await fixture.componentInstance.choose("inherit");

        expect(api.invoke).toHaveBeenCalledWith(previewHouseholdRoundingImpact, {
            body: { amountRounding: null },
            householdId: HOUSEHOLD_ID
        });

        fixture.componentInstance.cancel();
        await settle(fixture);

        expect(
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[value="exact"]')?.checked
        ).toBe(true);
        expect(api.invoke).not.toHaveBeenCalledWith(updateHouseholdSettings, expect.anything());
    });

    it("is disabled on an archived household, and previews nothing", async () => {
        expect.hasAssertions();

        households.current.set({ ...TEST_HOUSEHOLD, archivedAt: "2026-01-01T00:00:00.000Z" });
        const fixture = await render({ kind: "household" });
        await fixture.componentInstance.choose("multipleOf5");

        expect((fixture.nativeElement as HTMLElement).querySelector("fieldset")?.disabled).toBe(true);
        expect(api.invoke).not.toHaveBeenCalledWith(previewHouseholdRoundingImpact, expect.anything());
    });

    it("names each amount an impact is about", () => {
        expect.hasAssertions();

        const item = required(IMPACT.households[0]?.impact.changes[0], "impact item");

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
