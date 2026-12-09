import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { getHouseholdSettings } from "@buddy/api-client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import {
    createFakeHouseholdContext,
    provideFakeHouseholdContext,
    TEST_HOUSEHOLD
} from "../../../testing/fake-household-context";
import { createFakeRealtime, provideFakeRealtime } from "../../../testing/fake-realtime";
import { translocoTesting } from "../../../testing/transloco-testing";
import { BUDDY_MODULES } from "../modules/buddy-module";
import { Notifier } from "../notifications/notifier.service";
import { HouseholdSettingsPageComponent } from "./household-settings-page.component";

describe("the household settings page", () => {
    let api: FakeApi;

    beforeEach(() => {
        api = createFakeApi();
        api.handlers.set(getHouseholdSettings, () => ({
            effective: { amountRounding: "evenDollar" },
            inherited: { amountRounding: "dollar" },
            scope: `household:${TEST_HOUSEHOLD.id}`,
            values: { amountRounding: "evenDollar" }
        }));
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([]),
                provideFakeApi(api),
                provideFakeHouseholdContext(createFakeHouseholdContext()),
                provideFakeRealtime(createFakeRealtime()),
                {
                    provide: BUDDY_MODULES,
                    useValue: [
                        {
                            id: "monthly-budget",
                            labelKey: "modules.monthlyBudget.name",
                            settingsRoute: "monthly-budget/settings"
                        }
                    ]
                },
                { provide: Notifier, useValue: { error: vi.fn<() => void>(), success: vi.fn<() => void>() } }
            ]
        });
    });

    async function render(): Promise<HTMLElement> {
        const fixture = TestBed.createComponent(HouseholdSettingsPageComponent);
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
        await fixture.whenStable();
        return fixture.nativeElement as HTMLElement;
    }

    it("shows the current household's rounding, with what inheriting from the app gives", async () => {
        expect.hasAssertions();

        const host = await render();

        expect(host.textContent).toContain("Settings of Maple only.");
        expect(api.invoke).toHaveBeenCalledWith(getHouseholdSettings, { householdId: TEST_HOUSEHOLD.id });
        expect(host.querySelector<HTMLInputElement>('input[value="evenDollar"]')?.checked).toBe(true);
        expect(host.querySelector('[data-testid="rounding-option-inherit"]')?.textContent).toContain(
            "Same as the app (currently: Whole dollar)"
        );
    });

    it("links to the app settings and to each module's settings", async () => {
        expect.hasAssertions();

        const host = await render();

        expect(host.querySelector("h1")?.textContent).toContain("Household settings");
        expect(host.querySelector('a[href="/monthly-budget/settings"]')).not.toBeNull();
        expect(host.querySelector('a[href="/settings"]')).not.toBeNull();
    });
});
