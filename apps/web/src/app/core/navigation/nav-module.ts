import {
    lucideHouse,
    lucideHousePlus,
    lucideLandmark,
    lucideMonitorCog,
    lucideSettings,
    lucideSlidersHorizontal,
    lucideUsers
} from "@ng-icons/lucide";

import type { BuddyModule } from "../modules/buddy-module";

/** A module as the side navigation shows it: a collapsible entry with its views. */
export interface NavModule {
    /** SVG markup of the module icon, rendered with `<ng-icon [svg]>`. */
    readonly icon: string;
    /** Unique id of the entry, remembered among the open modules. */
    readonly id: string;
    /** Transloco key of the module name. */
    readonly labelKey: string;
    /** The module pages, in navigation order. */
    readonly views: readonly NavModuleView[];
}

/** A page listed under its module in the side navigation. */
export interface NavModuleView {
    /** SVG markup of the view icon, rendered with `<ng-icon [svg]>`. */
    readonly icon: string;
    /** Transloco key of the view name. */
    readonly labelKey: string;
    /** Absolute route of the view (`/monthly-budget/months`). */
    readonly route: string;
}

/** The household pages, declared by the app: its settings, participants and accounts. */
export const HOUSEHOLD_NAV_MODULE: NavModule = {
    icon: lucideHouse,
    id: "household",
    labelKey: "nav.modules.household",
    views: [
        { icon: lucideSlidersHorizontal, labelKey: "nav.householdSettings", route: "/settings/household" },
        { icon: lucideUsers, labelKey: "nav.participants", route: "/participants" },
        { icon: lucideLandmark, labelKey: "nav.accounts", route: "/accounts" }
    ]
};

/** The app configuration pages, declared by the app: the app settings and the households management. */
export const SETTINGS_NAV_MODULE: NavModule = {
    icon: lucideSettings,
    id: "settings",
    labelKey: "nav.modules.settings",
    views: [
        { icon: lucideMonitorCog, labelKey: "nav.views.app", route: "/settings" },
        { icon: lucideHousePlus, labelKey: "nav.households", route: "/households" }
    ]
};

/**
 * The id of the module holding the page at `url` (query, matrix parameters and fragment ignored): the module of the
 * longest view route that is the path or one of its parents, so `/settings/household` belongs to the household and not
 * to the app settings at `/settings`. `undefined` when no view matches.
 */
export function navModuleIdForUrl(modules: readonly NavModule[], url: string): string | undefined {
    const path = url.split(/[?#;]/u)[0] ?? url;
    let match: { readonly id: string; readonly length: number } | undefined;
    for (const module of modules) {
        for (const view of module.views) {
            const holds = path === view.route || path.startsWith(`${view.route}/`);
            if (holds && view.route.length > (match?.length ?? -1)) {
                match = { id: module.id, length: view.route.length };
            }
        }
    }
    return match?.id;
}

/** The side navigation entry of an installed module, its view paths made absolute. */
export function navModuleOf(module: BuddyModule): NavModule {
    return {
        icon: module.icon,
        id: module.id,
        labelKey: module.labelKey,
        views: module.views.map((view) => ({
            icon: view.icon,
            labelKey: view.labelKey,
            route: `/${module.route}/${view.path}`
        }))
    };
}
