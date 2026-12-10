import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { BUDDY_MODULES, buddyModuleRoutes, provideBuddyModules } from "./buddy-module";
import type { BuddyModule } from "./buddy-module";

const loadNothing = async (): Promise<[]> => Promise.resolve([]);

const FIRST: BuddyModule = {
    icon: "<svg></svg>",
    id: "monthly-budget",
    labelKey: "modules.monthlyBudget",
    loadChildren: loadNothing,
    route: "monthly-budget",
    settingsRoute: "monthly-budget/settings",
    views: []
};

describe("the module registry", () => {
    it("collects every registered module, in registration order", () => {
        expect.hasAssertions();

        const second: BuddyModule = { ...FIRST, labelKey: "modules.other", route: "other" };
        TestBed.configureTestingModule({ providers: [provideBuddyModules([FIRST]), provideBuddyModules([second])] });

        expect(TestBed.inject(BUDDY_MODULES).map((module) => module.route)).toStrictEqual(["monthly-budget", "other"]);
    });

    it("mounts each module's lazy routes under its path", () => {
        expect.hasAssertions();
        expect(buddyModuleRoutes([FIRST])).toStrictEqual([{ loadChildren: loadNothing, path: "monthly-budget" }]);
    });
});
