import { type } from "arktype";

import { settingScopeSchema } from "./setting-scope.js";
import { effectiveSettingsSchema, settingValueSchemas, settingValuesSchema } from "./setting-values.js";

/**
 * `GET` and `PUT /api/settings/:scope` response: the values stored in this layer (a missing key is inherited) and the
 * effective values once every layer is resolved.
 */
export const settingsResponseSchema = type({
    "+": "delete",
    effective: effectiveSettingsSchema,
    scope: settingScopeSchema,
    values: settingValuesSchema
});

export type SettingsResponse = typeof settingsResponseSchema.infer;

/**
 * `PUT /api/settings/:scope` body. A given key is stored in the layer; `null` removes it, so the layer inherits the
 * value again ("inherit from the app"). A missing key is unchanged.
 */
export const updateSettingsRequestSchema = type({
    "+": "delete",
    values: {
        "+": "delete",
        "amountRounding?": settingValueSchemas.amountRounding.or("null")
    }
});

export type UpdateSettingsRequest = typeof updateSettingsRequestSchema.infer;
