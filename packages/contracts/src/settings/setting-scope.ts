import { type } from "arktype";

import type { EntityId } from "../primitives/entity-id.js";

/** Scope of the instance-wide settings layer (the global layer). */
export const APP_SETTING_SCOPE = "app";

/** Id of the monthly budget module. */
export const MONTHLY_BUDGET_MODULE_ID = "monthly-budget";

/** The ids of the modules plugged into the app. A module adds its id here. */
export const MODULE_IDS = [MONTHLY_BUDGET_MODULE_ID] as const;

export const moduleIdSchema = type.enumerated(...MODULE_IDS);

/** The scope of the settings layer of one module in one household: `household:<household id>:module:<module id>`. */
export type HouseholdModuleSettingScope = `household:${string}:module:${ModuleId}`;

/** The scope of a household's settings layer: `household:<household id>`. */
export type HouseholdSettingScope = `household:${string}`;

export type ModuleId = (typeof MODULE_IDS)[number];

/** What a scope names: the global layer, a household's layer, or the layer of a module in a household. */
export type ParsedSettingScope =
    | { readonly householdId: EntityId; readonly kind: "household" }
    | { readonly householdId: EntityId; readonly kind: "householdModule"; readonly moduleId: ModuleId }
    | { readonly kind: "app" };

/** A settings layer, from the most general to the most specific. */
export type SettingScope = HouseholdModuleSettingScope | HouseholdSettingScope | typeof APP_SETTING_SCOPE;

/** A UUID v7, as `string.uuid.v7` accepts it. */
const UUID_V7_PATTERN = "[\\dA-Fa-f]{8}-[\\dA-Fa-f]{4}-7[\\dA-Fa-f]{3}-[89ABab][\\dA-Fa-f]{3}-[\\dA-Fa-f]{12}";

const MODULE_ID_PATTERN = MODULE_IDS.map((moduleId) => moduleId.replaceAll(/[$()*+.?[\\\]^{|}]/gu, "\\$&")).join("|");

const HOUSEHOLD_SCOPE_PATTERN = new RegExp(`^household:(${UUID_V7_PATTERN})$`, "u");

const HOUSEHOLD_MODULE_SCOPE_PATTERN = new RegExp(
    `^household:(${UUID_V7_PATTERN}):module:(${MODULE_ID_PATTERN})$`,
    "u"
);

/**
 * The layer a setting is stored in: `app` (the whole instance), `household:<household id>` (one household), or
 * `household:<household id>:module:<module id>` for a known module id (one module in one household). The longest
 * scope (68 characters for `monthly-budget`) fits the `scope` column (`VARCHAR(100)`). Typed as `string`, as the
 * OpenAPI document and the generated client see it; {@link settingScopeSchema} narrows the type.
 */
export const settingScopeTextSchema = type
    .enumerated(APP_SETTING_SCOPE)
    .or(HOUSEHOLD_SCOPE_PATTERN)
    .or(HOUSEHOLD_MODULE_SCOPE_PATTERN);

/** {@link settingScopeTextSchema}, typed as a {@link SettingScope}. */
export const settingScopeSchema = settingScopeTextSchema.as<SettingScope>();

/** The scope of the settings layer of a module in a household. */
export function householdModuleSettingScope(householdId: EntityId, moduleId: ModuleId): HouseholdModuleSettingScope {
    return `household:${householdId.toLowerCase()}:module:${moduleId}`;
}

/** The scope of a household's settings layer. */
export function householdSettingScope(householdId: EntityId): HouseholdSettingScope {
    return `household:${householdId.toLowerCase()}`;
}

/** What a scope names. Throws on a string that is not a scope (scopes are validated with {@link settingScopeSchema}). */
export function parseSettingScope(scope: SettingScope): ParsedSettingScope {
    if (scope === APP_SETTING_SCOPE) {
        return { kind: "app" };
    }
    const moduleMatch = HOUSEHOLD_MODULE_SCOPE_PATTERN.exec(scope);
    const moduleId = MODULE_IDS.find((candidate) => candidate === moduleMatch?.[2]);
    const moduleHouseholdId = moduleMatch?.[1];
    if (typeof moduleHouseholdId === "string" && typeof moduleId === "string") {
        return { householdId: moduleHouseholdId, kind: "householdModule", moduleId };
    }
    const householdId = HOUSEHOLD_SCOPE_PATTERN.exec(scope)?.[1];
    if (typeof householdId === "string") {
        return { householdId, kind: "household" };
    }
    throw new RangeError(`Not a setting scope: ${scope}`);
}
