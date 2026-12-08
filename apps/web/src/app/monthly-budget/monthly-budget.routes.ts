import type { Routes } from "@angular/router";

/** The pages of the monthly budget module, under its layout. Months is the default page. */
export const MONTHLY_BUDGET_ROUTES: Routes = [
    {
        path: "",
        loadComponent: async () =>
            import("./monthly-budget-layout.component").then((module) => module.MonthlyBudgetLayoutComponent),
        children: [
            { path: "", pathMatch: "full", redirectTo: "months" },
            {
                path: "months",
                loadComponent: async () =>
                    import("../core/placeholder/placeholder-page.component").then(
                        (module) => module.PlaceholderPageComponent
                    ),
                data: { hideTitle: true, titleKey: "modules.monthlyBudget.pages.months" }
            },
            {
                path: "template",
                loadComponent: async () =>
                    import("../core/placeholder/placeholder-page.component").then(
                        (module) => module.PlaceholderPageComponent
                    ),
                data: { hideTitle: true, titleKey: "modules.monthlyBudget.pages.template" }
            },
            {
                path: "incomes",
                loadComponent: async () =>
                    import("../core/placeholder/placeholder-page.component").then(
                        (module) => module.PlaceholderPageComponent
                    ),
                data: { hideTitle: true, titleKey: "modules.monthlyBudget.pages.incomes" }
            },
            {
                path: "expenses",
                loadComponent: async () =>
                    import("../core/placeholder/placeholder-page.component").then(
                        (module) => module.PlaceholderPageComponent
                    ),
                data: { hideTitle: true, titleKey: "modules.monthlyBudget.pages.expenses" }
            },
            {
                path: "settings",
                loadComponent: async () =>
                    import("../core/placeholder/placeholder-page.component").then(
                        (module) => module.PlaceholderPageComponent
                    ),
                data: { hideTitle: true, titleKey: "modules.monthlyBudget.pages.settings" }
            }
        ]
    }
];
