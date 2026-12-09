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
                    import("./months/months-page.component").then((module) => module.MonthsPageComponent)
            },
            {
                path: "template",
                loadComponent: async () =>
                    import("./template/template-editor-page.component").then(
                        (module) => module.TemplateEditorPageComponent
                    )
            },
            {
                path: "incomes",
                loadComponent: async () =>
                    import("./incomes/incomes-page.component").then((module) => module.IncomesPageComponent)
            },
            {
                path: "expenses",
                loadComponent: async () =>
                    import("./expenses/expenses-page.component").then((module) => module.ExpensesPageComponent)
            },
            {
                path: "settings",
                loadComponent: async () =>
                    import("./settings/module-settings-page.component").then(
                        (module) => module.ModuleSettingsPageComponent
                    )
            }
        ]
    }
];
