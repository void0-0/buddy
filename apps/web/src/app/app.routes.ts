import { inject } from "@angular/core";
import type { Type } from "@angular/core";
import type { Routes } from "@angular/router";

import { API_UNAVAILABLE_PATH } from "./core/api-unavailable/api-unavailable-path";
import { ShellComponent } from "./core/layout/shell.component";
import { BUDDY_MODULES, buddyModuleRoutes } from "./core/modules/buddy-module";
import { SETUP_PATH } from "./core/setup/setup-path";
import { setupGuard, setupPageGuard } from "./core/setup/setup.guards";
import { INSTALLED_MODULES } from "./installed-modules";

const loadPlaceholderPage = async (): Promise<Type<unknown>> =>
    import("./core/placeholder/placeholder-page.component").then((module) => module.PlaceholderPageComponent);

export const routes: Routes = [
    {
        path: API_UNAVAILABLE_PATH,
        loadComponent: async () =>
            import("./core/api-unavailable/api-unavailable-page.component").then(
                (module) => module.ApiUnavailablePageComponent
            )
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
            { path: "participants", data: { titleKey: "nav.participants" }, loadComponent: loadPlaceholderPage },
            { path: "accounts", data: { titleKey: "nav.accounts" }, loadComponent: loadPlaceholderPage },
            { path: "households", data: { titleKey: "nav.households" }, loadComponent: loadPlaceholderPage },
            { path: "settings", data: { titleKey: "nav.settings" }, loadComponent: loadPlaceholderPage }
        ],
        component: ShellComponent
    },
    { path: "**", redirectTo: "" }
];
