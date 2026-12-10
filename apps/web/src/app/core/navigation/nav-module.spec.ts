import { describe, expect, it } from "vitest";

import type { BuddyModule } from "../modules/buddy-module";
import { HOUSEHOLD_NAV_MODULE, navModuleIdForUrl, navModuleOf, SETTINGS_NAV_MODULE } from "./nav-module";

const MODULE: BuddyModule = {
    icon: "<svg>module</svg>",
    id: "monthly-budget",
    labelKey: "modules.monthlyBudget.name",
    loadChildren: async () => Promise.resolve([]),
    route: "monthly-budget",
    settingsRoute: "monthly-budget/settings",
    views: [
        { icon: "<svg>months</svg>", labelKey: "modules.monthlyBudget.pages.months", path: "months" },
        { icon: "<svg>settings</svg>", labelKey: "modules.monthlyBudget.pages.settings", path: "settings" }
    ]
};

const NAV_MODULES = [navModuleOf(MODULE), HOUSEHOLD_NAV_MODULE, SETTINGS_NAV_MODULE];

describe("the side navigation modules", () => {
    it("build an installed module's entry, its view paths made absolute", () => {
        expect.hasAssertions();
        expect(navModuleOf(MODULE)).toStrictEqual({
            icon: "<svg>module</svg>",
            id: "monthly-budget",
            labelKey: "modules.monthlyBudget.name",
            views: [
                {
                    icon: "<svg>months</svg>",
                    labelKey: "modules.monthlyBudget.pages.months",
                    route: "/monthly-budget/months"
                },
                {
                    icon: "<svg>settings</svg>",
                    labelKey: "modules.monthlyBudget.pages.settings",
                    route: "/monthly-budget/settings"
                }
            ]
        });
    });

    it("declare the household and the configuration pages of the app", () => {
        expect.hasAssertions();
        expect(HOUSEHOLD_NAV_MODULE.views.map((view) => view.route)).toStrictEqual([
            "/settings/household",
            "/participants",
            "/accounts"
        ]);
        expect(SETTINGS_NAV_MODULE.views.map((view) => view.route)).toStrictEqual(["/settings", "/households"]);
    });

    it("find the module of the current page, query and fragment ignored", () => {
        expect.hasAssertions();
        expect(navModuleIdForUrl(NAV_MODULES, "/monthly-budget/months")).toBe("monthly-budget");
        expect(navModuleIdForUrl(NAV_MODULES, "/monthly-budget/months/2026-12?line=1#top")).toBe("monthly-budget");
        expect(navModuleIdForUrl(NAV_MODULES, "/participants")).toBe("household");
        expect(navModuleIdForUrl(NAV_MODULES, "/households")).toBe("settings");
    });

    it("prefer the longest matching view, so the household settings belong to the household", () => {
        expect.hasAssertions();
        expect(navModuleIdForUrl(NAV_MODULES, "/settings/household")).toBe("household");
        expect(navModuleIdForUrl(NAV_MODULES, "/settings")).toBe("settings");
    });

    it("find no module for a page outside the navigation", () => {
        expect.hasAssertions();
        expect(navModuleIdForUrl(NAV_MODULES, "/setup")).toBeUndefined();
        expect(navModuleIdForUrl(NAV_MODULES, "/participantsx")).toBeUndefined();
    });
});
