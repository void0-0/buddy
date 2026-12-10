import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { afterEach, describe, expect, it } from "vitest";

import { required } from "../../../testing/dom";
import { createFakeHouseholdContext, provideFakeHouseholdContext } from "../../../testing/fake-household-context";
import { FakeScreen } from "../../../testing/fake-screen";
import { translocoTesting } from "../../../testing/transloco-testing";
import { provideBuddyModules } from "../modules/buddy-module";
import type { BuddyModule } from "../modules/buddy-module";
import { SideNavState } from "./side-nav-state.service";
import { SideNavComponent } from "./side-nav.component";

@Component({ selector: "buddy-empty-page", template: "" })
class EmptyPageComponent {}

const MODULE: BuddyModule = {
    icon: "<svg></svg>",
    id: "monthly-budget",
    labelKey: "modules.monthlyBudget.name",
    loadChildren: async () => Promise.resolve([]),
    route: "monthly-budget",
    settingsRoute: "monthly-budget/settings",
    views: [
        { icon: "<svg></svg>", labelKey: "modules.monthlyBudget.pages.months", path: "months" },
        { icon: "<svg></svg>", labelKey: "modules.monthlyBudget.pages.incomes", path: "incomes" }
    ]
};

const ROUTES = [
    "monthly-budget/months",
    "monthly-budget/incomes",
    "participants",
    "settings",
    "settings/household"
].map((path) => ({ component: EmptyPageComponent, path }));

describe("the side navigation", () => {
    afterEach(() => {
        localStorage.clear();
        FakeScreen.uninstall();
        document.body.innerHTML = "";
    });

    async function render(url: string, wide = true): Promise<ComponentFixture<SideNavComponent>> {
        new FakeScreen(wide).install();
        TestBed.configureTestingModule({
            imports: [translocoTesting()],
            providers: [
                provideRouter(ROUTES),
                provideBuddyModules([MODULE]),
                provideFakeHouseholdContext(createFakeHouseholdContext())
            ]
        });
        await TestBed.inject(Router).navigateByUrl(url);
        const fixture = TestBed.createComponent(SideNavComponent);
        await fixture.whenStable();
        return fixture;
    }

    function host(fixture: ComponentFixture<SideNavComponent>): HTMLElement {
        return fixture.nativeElement as HTMLElement;
    }

    function moduleButton(fixture: ComponentFixture<SideNavComponent>, id: string): HTMLButtonElement {
        return required(host(fixture).querySelector<HTMLButtonElement>(`[data-testid="nav-module-${id}"]`), id);
    }

    function views(fixture: ComponentFixture<SideNavComponent>, id: string): HTMLElement {
        return required(host(fixture).querySelector<HTMLElement>(`[data-testid="nav-views-${id}"]`), `${id} views`);
    }

    function moduleState(
        fixture: ComponentFixture<SideNavComponent>,
        id: string
    ): { readonly expanded: string | null; readonly inert: boolean } {
        return { expanded: moduleButton(fixture, id).getAttribute("aria-expanded"), inert: views(fixture, id).inert };
    }

    function viewLinks(fixture: ComponentFixture<SideNavComponent>): string[] {
        return [...host(fixture).querySelectorAll("nav a")].map((link) => link.getAttribute("href") ?? "");
    }

    it("renders the installed modules, then the household and the configuration, each with its views", async () => {
        expect.hasAssertions();

        const fixture = await render("/monthly-budget/months");

        expect(
            [...host(fixture).querySelectorAll("nav li > button")].map((button) => button.textContent.trim())
        ).toStrictEqual(["Monthly budget", "Household", "Configuration"]);
        expect(viewLinks(fixture)).toStrictEqual([
            "/monthly-budget/months",
            "/monthly-budget/incomes",
            "/settings/household",
            "/participants",
            "/accounts",
            "/settings",
            "/households"
        ]);
    });

    it("opens the module of the current page and marks its view as the current page", async () => {
        expect.hasAssertions();

        const fixture = await render("/settings/household");

        expect(moduleState(fixture, "household")).toStrictEqual({ expanded: "true", inert: false });
        expect(moduleState(fixture, "settings")).toStrictEqual({ expanded: "false", inert: true });
        expect(host(fixture).querySelector('[aria-current="page"]')?.getAttribute("href")).toBe("/settings/household");
    });

    it("opens and closes a module with a click on its whole row, without navigating", async () => {
        expect.hasAssertions();

        const fixture = await render("/monthly-budget/months");
        const router = TestBed.inject(Router);
        moduleButton(fixture, "household").click();
        await fixture.whenStable();

        expect(moduleState(fixture, "household")).toStrictEqual({ expanded: "true", inert: false });
        expect(moduleState(fixture, "monthly-budget")).toStrictEqual({ expanded: "true", inert: false });
        expect(router.url).toBe("/monthly-budget/months");

        moduleButton(fixture, "household").click();
        await fixture.whenStable();

        expect(moduleState(fixture, "household")).toStrictEqual({ expanded: "false", inert: true });
    });

    it("opens the module of the page again at the next navigation", async () => {
        expect.hasAssertions();

        const fixture = await render("/monthly-budget/months");
        moduleButton(fixture, "monthly-budget").click();
        await fixture.whenStable();
        await TestBed.inject(Router).navigateByUrl("/monthly-budget/incomes");
        await fixture.whenStable();

        expect(moduleButton(fixture, "monthly-budget").getAttribute("aria-expanded")).toBe("true");
    });

    it("keeps every name for screen readers once collapsed", async () => {
        expect.hasAssertions();

        const fixture = await render("/monthly-budget/months");
        TestBed.inject(SideNavState).toggleCollapsed();
        await fixture.whenStable();

        expect(host(fixture).querySelector('[data-testid="side-nav"]')?.getAttribute("data-collapsed")).toBe("true");
        expect(moduleButton(fixture, "household").querySelector(".sr-only")?.textContent.trim()).toBe("Household");
        expect(
            [...host(fixture).querySelectorAll("nav a .sr-only")].map((label) => label.textContent.trim())
        ).toContain("Months");
        expect(host(fixture).querySelector('[data-testid="preferences-trigger"]')).not.toBeNull();
        expect(host(fixture).querySelector('[data-testid="language-trigger"]')).toBeNull();
    });

    it("closes over the content below md with the scrim, Escape or a navigation", async () => {
        expect.hasAssertions();

        const fixture = await render("/monthly-budget/months", false);
        const state = TestBed.inject(SideNavState);

        expect(state.collapsed()).toBe(true);

        state.toggleCollapsed();
        await fixture.whenStable();
        required(host(fixture).querySelector<HTMLElement>('[data-testid="side-nav-scrim"]'), "scrim").click();
        await fixture.whenStable();

        expect(state.collapsed()).toBe(true);
        expect(host(fixture).querySelector('[data-testid="side-nav-scrim"]')).toBeNull();

        state.toggleCollapsed();
        document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
        await fixture.whenStable();

        expect(state.collapsed()).toBe(true);

        state.toggleCollapsed();
        await TestBed.inject(Router).navigateByUrl("/participants");
        await fixture.whenStable();

        expect(state.collapsed()).toBe(true);
    });
});
