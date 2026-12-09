import { ApplicationRef, Injector, runInInjectionContext } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { getTemplate, listBudgetMonths } from "@buddy/api-client";
import type { BudgetMonthListResponse, TemplateResponse } from "@buddy/contracts";
import { beforeEach, describe, expect, it } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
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
import { BannerService } from "../../core/banners/banner.service";
import { LATE_MONTH_BANNER_ID, TEMPLATE_INVALID_BANNER_ID, watchMonthlyBudgetBanners } from "./monthly-budget-banners";

const VALID: TemplateResponse = { householdId: TEST_HOUSEHOLD.id, lines: [], validation: [], version: 1 };
const INVALID: TemplateResponse = {
    ...VALID,
    validation: [
        { code: "TEMPLATE_MISSING_LINE", expenseId: "0193f5a0-0000-7000-8000-0000000000e1", expenseKind: "fixed" }
    ]
};
const MONTHS: BudgetMonthListResponse = {
    defaultMonth: "2026-02",
    months: [
        {
            archivedAt: null,
            generatedAt: "2026-02-01T05:00:00.000Z",
            id: "0193f5a0-0000-7000-8000-000000000201",
            lineCount: 3,
            month: "2026-02",
            paidLineCount: 1,
            status: "late"
        }
    ]
};

async function settle(): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await TestBed.inject(ApplicationRef).whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

describe("the monthly budget banners", () => {
    let api: FakeApi;
    let households: FakeHouseholdContext;
    let realtime: FakeRealtime;
    let template: TemplateResponse;

    beforeEach(() => {
        api = createFakeApi();
        households = createFakeHouseholdContext();
        realtime = createFakeRealtime();
        template = INVALID;
        api.handlers.set(getTemplate, () => template);
        api.handlers.set(listBudgetMonths, () => MONTHS);
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter([
                    { children: [], path: "monthly-budget/template" },
                    { children: [], path: "monthly-budget/months" }
                ]),
                provideFakeApi(api),
                provideFakeHouseholdContext(households),
                provideFakeRealtime(realtime)
            ]
        });
        runInInjectionContext(TestBed.inject(Injector), watchMonthlyBudgetBanners);
    });

    it("shows the invalid template banner with the overloaded Budou, until the template is fixed", async () => {
        expect.hasAssertions();

        await settle();
        const banners = TestBed.inject(BannerService);

        expect(banners.banners().find((banner) => banner.id === TEMPLATE_INVALID_BANNER_ID)).toMatchObject({
            actions: [{ link: "/monthly-budget/template" }],
            budou: "overloaded",
            tone: "destructive"
        });

        template = VALID;
        realtime.emit("template");
        await settle();

        expect(banners.banners().some((banner) => banner.id === TEMPLATE_INVALID_BANNER_ID)).toBe(false);
    });

    it("is not shown on the template editor, which has its own summary", async () => {
        expect.hasAssertions();

        await TestBed.inject(Router).navigateByUrl("/monthly-budget/template");
        await settle();
        const banners = TestBed.inject(BannerService);

        expect(banners.banners().some((banner) => banner.id === TEMPLATE_INVALID_BANNER_ID)).toBe(false);

        await TestBed.inject(Router).navigateByUrl("/monthly-budget/months");
        await settle();

        expect(banners.banners().some((banner) => banner.id === TEMPLATE_INVALID_BANNER_ID)).toBe(true);
    });

    it("points to the oldest unfinished month", async () => {
        expect.hasAssertions();

        await settle();

        expect(
            TestBed.inject(BannerService)
                .banners()
                .find((banner) => banner.id === LATE_MONTH_BANNER_ID)
        ).toMatchObject({
            actions: [{ link: "/monthly-budget/months", queryParams: { month: "2026-02" } }],
            params: { month: "February 2026" },
            tone: "warning"
        });
    });

    it("stays hidden while the household is archived", async () => {
        expect.hasAssertions();

        households.current.set({ ...TEST_HOUSEHOLD, archivedAt: "2026-03-01T00:00:00.000Z" });
        await settle();

        expect(TestBed.inject(BannerService).banners()).toStrictEqual([]);
    });
});
