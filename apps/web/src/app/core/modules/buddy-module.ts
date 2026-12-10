import { InjectionToken } from "@angular/core";
import type { Injector, Provider } from "@angular/core";
import type { LoadChildrenCallback, Routes } from "@angular/router";
import type { ModuleId } from "@buddy/contracts";

/**
 * A functional module plugged into the shell (the MVP has one: the monthly budget). One definition feeds two
 * registries, because routes must be known before any injector exists:
 * - the routes, static: `app.routes.ts` mounts `buddyModuleRoutes(INSTALLED_MODULES)` under the shell;
 * - the side navigation and the settings links, through DI: `app.config.ts` registers the same list under
 *   {@link BUDDY_MODULES} with {@link provideBuddyModules}, and the side navigation, the shortcuts and the settings
 *   pages read it.
 *
 * Adding a module means one definition added to `INSTALLED_MODULES`; it never touches another module.
 */
export interface BuddyModule {
    /** SVG markup of the navigation icon (an `@ng-icons/lucide` icon), rendered with `<ng-icon [svg]>`. */
    readonly icon: string;
    /** Module id, as known by the API (`MODULE_IDS` of `@buddy/contracts`). */
    readonly id: ModuleId;
    /** Transloco key of the module name. */
    readonly labelKey: string;
    /** Lazy routes of the module, mounted under {@link route}. */
    readonly loadChildren: LoadChildrenCallback;
    /** Path segment the module is mounted under (`monthly-budget`). */
    readonly route: string;
    /** Route of the module settings page, relative to the app root (`monthly-budget/settings`); linked by the app settings page. */
    readonly settingsRoute: string;
    /** Keyboard shortcuts to the module pages, listed in the shortcuts help after the shell's own. */
    readonly shortcuts?: readonly BuddyShortcut[];
    /**
     * Runs once when the shell opens, with the shell's injector: what the module shows on every page (its global
     * banners). It should load its code lazily, so the module stays out of the initial bundle.
     */
    readonly startInShell?: (injector: Injector) => Promise<void>;
    /** The module pages, in navigation order: the side navigation lists them under the module. */
    readonly views: readonly BuddyModuleView[];
}

/** A page of a module, as the side navigation lists it. */
export interface BuddyModuleView {
    /** SVG markup of the view icon (an `@ng-icons/lucide` icon), rendered with `<ng-icon [svg]>`. */
    readonly icon: string;
    /** Transloco key of the view name. */
    readonly labelKey: string;
    /** Path of the view, relative to the module {@link BuddyModule.route} (`months`). */
    readonly path: string;
}

/** A navigation shortcut: two keys typed one after the other (`g m`), leading to a route. */
export interface BuddyShortcut {
    /** The keys, typed in sequence, such as `["g", "m"]`. */
    readonly keys: readonly [string, string];
    /** Transloco key of what the shortcut opens. */
    readonly labelKey: string;
    /** Absolute route (`/monthly-budget/months`). */
    readonly route: string;
}

/** The registered modules, in navigation order (a multi-provider: each module adds itself). */
export const BUDDY_MODULES = new InjectionToken<readonly BuddyModule[]>("BUDDY_MODULES");

/** The shell child routes of the given modules: each module's lazy routes under its path. */
export function buddyModuleRoutes(modules: readonly BuddyModule[]): Routes {
    return modules.map((module) => ({ loadChildren: module.loadChildren, path: module.route }));
}

/** Registers modules under {@link BUDDY_MODULES}. */
export function provideBuddyModules(modules: readonly BuddyModule[]): Provider[] {
    return modules.map((module) => ({ multi: true, provide: BUDDY_MODULES, useValue: module }));
}
