import { runInInjectionContext } from "@angular/core";
import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import {
    lucideCalendarCheck,
    lucideLayoutGrid,
    lucideReceipt,
    lucideSettings2,
    lucideTrendingUp,
    lucideWallet
} from "@ng-icons/lucide";

import type { BuddyModule } from "../core/modules/buddy-module";

/** The monthly budget module: incomes, expenses, the template and the budget months. */
export const MONTHLY_BUDGET_MODULE: BuddyModule = {
    icon: lucideWallet,
    id: MONTHLY_BUDGET_MODULE_ID,
    labelKey: "modules.monthlyBudget.name",
    loadChildren: async () => import("./monthly-budget.routes").then((routes) => routes.MONTHLY_BUDGET_ROUTES),
    route: MONTHLY_BUDGET_MODULE_ID,
    settingsRoute: `${MONTHLY_BUDGET_MODULE_ID}/settings`,
    shortcuts: [
        {
            keys: ["g", "m"],
            labelKey: "modules.monthlyBudget.pages.months",
            route: `/${MONTHLY_BUDGET_MODULE_ID}/months`
        },
        {
            keys: ["g", "t"],
            labelKey: "modules.monthlyBudget.pages.template",
            route: `/${MONTHLY_BUDGET_MODULE_ID}/template`
        },
        {
            keys: ["g", "i"],
            labelKey: "modules.monthlyBudget.pages.incomes",
            route: `/${MONTHLY_BUDGET_MODULE_ID}/incomes`
        },
        {
            keys: ["g", "e"],
            labelKey: "modules.monthlyBudget.pages.expenses",
            route: `/${MONTHLY_BUDGET_MODULE_ID}/expenses`
        },
        {
            keys: ["g", "b"],
            labelKey: "modules.monthlyBudget.shortcuts.settings",
            route: `/${MONTHLY_BUDGET_MODULE_ID}/settings`
        }
    ],
    startInShell: async (injector) =>
        import("./banners/monthly-budget-banners").then((banners) => {
            runInInjectionContext(injector, banners.watchMonthlyBudgetBanners);
        }),
    views: [
        { icon: lucideCalendarCheck, labelKey: "modules.monthlyBudget.pages.months", path: "months" },
        { icon: lucideLayoutGrid, labelKey: "modules.monthlyBudget.pages.template", path: "template" },
        { icon: lucideTrendingUp, labelKey: "modules.monthlyBudget.pages.incomes", path: "incomes" },
        { icon: lucideReceipt, labelKey: "modules.monthlyBudget.pages.expenses", path: "expenses" },
        { icon: lucideSettings2, labelKey: "modules.monthlyBudget.pages.settings", path: "settings" }
    ]
};
