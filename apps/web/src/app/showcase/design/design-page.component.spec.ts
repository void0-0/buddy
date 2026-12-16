import { HttpErrorResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { TZDate } from "@date-fns/tz";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { BannerService } from "../../core/banners/banner.service";
import { HOUSEHOLD_NAV_MODULE, navModuleOf, SETTINGS_NAV_MODULE } from "../../core/navigation/nav-module";
import { Notifier } from "../../core/notifications/notifier.service";
import { Clock } from "../../core/time/clock.service";
import { INSTALLED_MODULES } from "../../installed-modules";
import { DESIGN_BANNER_PREFIX } from "./design-feedback.component";
import { DesignPageComponent } from "./design-page.component";

/** The section ids of the page, in display order. */
const SECTION_IDS = [
    "colors",
    "typography",
    "buttons",
    "badges",
    "fields",
    "toasts",
    "dialogs",
    "loading",
    "empty",
    "table"
] as const;

interface NotifierDouble {
    readonly error: ReturnType<typeof vi.fn<(error: unknown) => void>>;
    readonly errorKey: ReturnType<typeof vi.fn<(key: string) => void>>;
    readonly info: ReturnType<typeof vi.fn<(key: string) => void>>;
    readonly success: ReturnType<typeof vi.fn<(key: string) => void>>;
    readonly warning: ReturnType<typeof vi.fn<(key: string) => void>>;
}

async function settle(fixture: ComponentFixture<DesignPageComponent>): Promise<void> {
    for (let round = 0; round < 3; round += 1) {
        await fixture.whenStable();
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
    }
}

function click(fixture: ComponentFixture<DesignPageComponent>, testId: string): void {
    required(
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`),
        testId
    ).click();
}

describe("the design page", () => {
    let notifier: NotifierDouble;

    beforeEach(() => {
        notifier = {
            error: vi.fn<(error: unknown) => void>(),
            errorKey: vi.fn<(key: string) => void>(),
            info: vi.fn<(key: string) => void>(),
            success: vi.fn<(key: string) => void>(),
            warning: vi.fn<(key: string) => void>()
        };
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideFakeApi(createFakeApi()),
                provideRouter([]),
                { provide: Notifier, useValue: notifier },
                {
                    provide: Clock,
                    useValue: { currentMonth: () => "2026-01", today: () => TZDate.tz("America/Toronto", 2026, 0, 10) }
                }
            ]
        });
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    async function render(): Promise<ComponentFixture<DesignPageComponent>> {
        const fixture = TestBed.createComponent(DesignPageComponent);
        await settle(fixture);
        return fixture;
    }

    it("renders every section", async () => {
        expect.hasAssertions();

        const fixture = await render();
        const page = fixture.nativeElement as HTMLElement;

        expect(page.querySelector("h1")?.textContent.trim()).toBe("Design system");
        expect(
            [...page.querySelectorAll("buddy-design-section")].map((section) => section.getAttribute("id"))
        ).toStrictEqual([...SECTION_IDS]);
    });

    it("toasts through the notifier", async () => {
        expect.hasAssertions();

        const fixture = await render();
        click(fixture, "design-toast-success");
        click(fixture, "design-toast-info");
        click(fixture, "design-toast-warning");
        click(fixture, "design-toast-api-error");

        expect(notifier.success).toHaveBeenCalledWith("showcase.design.toasts.successMessage");
        expect(notifier.info).toHaveBeenCalledWith("showcase.design.toasts.infoMessage");
        expect(notifier.warning).toHaveBeenCalledWith("showcase.design.toasts.warningMessage");
        expect(notifier.error).toHaveBeenCalledWith(expect.any(HttpErrorResponse));
    });

    it("shows banners under the header and removes them all", async () => {
        expect.hasAssertions();

        const banners = TestBed.inject(BannerService);
        const show = vi.spyOn(banners, "show");
        const fixture = await render();
        click(fixture, "design-banner-warning");
        click(fixture, "design-banner-budou");
        await settle(fixture);

        expect(show).toHaveBeenCalledWith(expect.objectContaining({ id: "design-warning", tone: "warning" }));
        expect(banners.banners().map((banner) => banner.id)).toStrictEqual(["design-warning", "design-budou"]);

        click(fixture, "design-banner-remove");

        expect(banners.banners()).toStrictEqual([]);
    });

    it("removes its banners when the page goes away", async () => {
        expect.hasAssertions();

        const banners = TestBed.inject(BannerService);
        banners.show({ id: "other", messageKey: "errors.unknown", tone: "info" });
        const fixture = await render();
        click(fixture, "design-banner-info");
        fixture.destroy();

        expect(banners.banners().map((banner) => banner.id)).toStrictEqual(["other"]);
        expect(DESIGN_BANNER_PREFIX).toBe("design-");
    });

    it("opens the confirmation dialog", async () => {
        expect.hasAssertions();

        const fixture = await render();
        click(fixture, "design-confirm-destructive");
        await settle(fixture);

        expect(document.querySelector('[role="alertdialog"] h2')?.textContent.trim()).toBe("Delete Rent?");

        document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
        await settle(fixture);

        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    });

    it("is listed nowhere in the side navigation", () => {
        expect.hasAssertions();

        const routes = [...INSTALLED_MODULES.map(navModuleOf), HOUSEHOLD_NAV_MODULE, SETTINGS_NAV_MODULE].flatMap(
            (module) => module.views.map((view) => view.route)
        );

        expect(routes.some((route) => route.includes("design"))).toBe(false);
    });
});
