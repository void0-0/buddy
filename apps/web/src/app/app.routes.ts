import { inject } from "@angular/core";
import type { Routes } from "@angular/router";

import { API_UNAVAILABLE_PATH } from "./core/api-unavailable/api-unavailable-path";
import { ShellComponent } from "./core/layout/shell.component";
import { BUDDY_MODULES, buddyModuleRoutes } from "./core/modules/buddy-module";
import { SETUP_PATH } from "./core/setup/setup-path";
import { setupGuard, setupPageGuard } from "./core/setup/setup.guards";
import { INSTALLED_MODULES } from "./installed-modules";

export const routes: Routes = [
    {
        path: API_UNAVAILABLE_PATH,
        loadComponent: async () =>
            import("./core/api-unavailable/api-unavailable-page.component").then(
                (module) => module.ApiUnavailablePageComponent
            )
    },
    {
        // Budou's playground, an easter egg: reachable only by its URL, outside the shell (no household needed).
        path: "mascot",
        loadComponent: async () =>
            import("./showcase/mascot/mascot-page.component").then((module) => module.MascotPageComponent)
    },
    {
        path: SETUP_PATH,
        loadComponent: async () =>
            import("./core/setup/setup-page.component").then((module) => module.SetupPageComponent),
        canActivate: [setupPageGuard]
    },
    {
        path: "",
        canActivate: [setupGuard],
        children: [
            {
                path: "",
                pathMatch: "full",
                // The MVP has a single module: home is that module.
                redirectTo: () => inject(BUDDY_MODULES)[0]?.route ?? "settings"
            },
            ...buddyModuleRoutes(INSTALLED_MODULES),
            {
                path: "participants",
                loadComponent: async () =>
                    import("./household/participants/participants-page.component").then(
                        (module) => module.ParticipantsPageComponent
                    )
            },
            {
                path: "accounts",
                loadComponent: async () =>
                    import("./household/accounts/accounts-page.component").then(
                        (module) => module.AccountsPageComponent
                    )
            },
            {
                path: "households",
                loadComponent: async () =>
                    import("./core/households/page/households-page.component").then(
                        (module) => module.HouseholdsPageComponent
                    )
            },
            {
                path: "settings",
                loadComponent: async () =>
                    import("./core/settings/app-settings-page.component").then(
                        (module) => module.AppSettingsPageComponent
                    )
            },
            {
                // The design system page: reachable only by its URL, listed nowhere.
                path: "design",
                loadComponent: async () =>
                    import("./showcase/design/design-page.component").then((module) => module.DesignPageComponent)
            },
            {
                path: "settings/household",
                loadComponent: async () =>
                    import("./core/settings/household-settings-page.component").then(
                        (module) => module.HouseholdSettingsPageComponent
                    )
            }
        ],
        component: ShellComponent
    },
    { path: "**", redirectTo: "" }
];
