import { type } from "arktype";

/** Scope of the instance-wide settings layer. */
export const APP_SETTING_SCOPE = "app";

/** Id of the monthly budget module. */
export const MONTHLY_BUDGET_MODULE_ID = "monthly-budget";

/** The ids of the modules plugged into the app. A module adds its id here. */
export const MODULE_IDS = [MONTHLY_BUDGET_MODULE_ID] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

/**
 * The layer a setting is stored in: `app` (the whole instance) or `module:<id>` for a known module id (such as
 * `module:monthly-budget`).
 */
export const settingScopeSchema = type.enumerated(
    APP_SETTING_SCOPE,
    ...MODULE_IDS.map((moduleId): `module:${ModuleId}` => `module:${moduleId}`)
);

export type SettingScope = typeof settingScopeSchema.infer;

/** The scope of a module's settings layer. */
export function moduleSettingScope(moduleId: ModuleId): SettingScope {
    return `module:${moduleId}`;
}
