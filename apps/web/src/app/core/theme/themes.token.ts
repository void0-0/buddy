import { InjectionToken } from "@angular/core";
import type { Provider } from "@angular/core";

import type { ThemeDefinition } from "./theme-definition";

/**
 * Every theme the app can use, registered as a multi-provider: the core registers Aurora, and a later
 * theme-customization module adds its own (or ones loaded from the API) without touching the core.
 */
export const THEMES = new InjectionToken<readonly ThemeDefinition[]>("THEMES");

/** Registers a theme under {@link THEMES}. */
export function provideTheme(theme: ThemeDefinition): Provider {
    return { multi: true, provide: THEMES, useValue: theme };
}
