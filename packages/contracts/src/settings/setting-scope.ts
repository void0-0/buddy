import { type } from "arktype";

/** Scope of the instance-wide settings layer. */
export const APP_SETTING_SCOPE = "app";

/** Id of the monthly budget module. */
export const MONTHLY_BUDGET_MODULE_ID = "monthly-budget";

/**
 * The layer a setting is stored in: `app` (the whole instance) or `module:<id>` (one module, such as
 * `module:monthly-budget`). A module id is kebab-case.
 */
export const settingScopeSchema = type(/^(?:app|module:[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/);

export type SettingScope = typeof settingScopeSchema.infer;

/** The scope of a module's settings layer. */
export function moduleSettingScope(moduleId: string): SettingScope {
    return `module:${moduleId}`;
}
