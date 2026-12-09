import { type } from "arktype";

import { settingScopeTextSchema } from "./setting-scope.js";
import { effectiveSettingsSchema, settingValueSchemas, settingValuesSchema } from "./setting-values.js";

/**
 * `GET` and `PUT` response of a settings layer (`/api/settings/app`, `/api/households/:householdId/settings`,
 * `/api/households/:householdId/modules/:moduleId/settings`): the values stored in this layer (a missing key is
 * inherited), the effective values once every layer is resolved, and `inherited`, what the more general layers alone
 * give (what a key set to "inherit" resolves to).
 */
export const settingsResponseSchema = type({
    "+": "delete",
    effective: effectiveSettingsSchema,
    inherited: effectiveSettingsSchema,
    scope: settingScopeTextSchema,
    values: settingValuesSchema
});

export type SettingsResponse = typeof settingsResponseSchema.infer;

/**
 * `PUT` body of a settings layer. A given key is stored in the layer; `null` removes it, so the layer inherits the
 * value again ("inherit from the household" or "from the app"). A missing key is unchanged. An unknown key is refused, so a typo is not
 * silently ignored.
 */
export const updateSettingsRequestSchema = type({
    "+": "delete",
    values: {
        "+": "reject",
        "amountRounding?": settingValueSchemas.amountRounding.or("null")
    }
});

export type UpdateSettingsRequest = typeof updateSettingsRequestSchema.infer;
