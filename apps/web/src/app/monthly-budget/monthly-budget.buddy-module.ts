import { MONTHLY_BUDGET_MODULE_ID } from "@buddy/contracts";
import { lucideWallet } from "@ng-icons/lucide";

import type { BuddyModule } from "../core/modules/buddy-module";

/** The monthly budget module: incomes, expenses, the template and the budget months. */
export const MONTHLY_BUDGET_MODULE: BuddyModule = {
    icon: lucideWallet,
    id: MONTHLY_BUDGET_MODULE_ID,
    labelKey: "modules.monthlyBudget.name",
    loadChildren: async () => import("./monthly-budget.routes").then((routes) => routes.MONTHLY_BUDGET_ROUTES),
    route: MONTHLY_BUDGET_MODULE_ID,
    settingsRoute: `${MONTHLY_BUDGET_MODULE_ID}/settings`
};
