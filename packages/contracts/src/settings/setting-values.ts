import { type } from "arktype";

import { amountRoundingSchema } from "../value-objects/amount-rounding.js";

/** The setting keys. */
export const SETTING_KEYS = ["amountRounding"] as const;

export const settingKeySchema = type.enumerated(...SETTING_KEYS);

export type SettingKey = typeof settingKeySchema.infer;

/**
 * The schema of each setting key. The `settings` table stores a JSON value per scope and key, validated with the
 * key's schema. Adding a setting means adding its key to {@link SETTING_KEYS} and here, with its default in {@link SETTING_DEFAULTS}.
 */
export const settingValueSchemas = {
    amountRounding: amountRoundingSchema
} as const satisfies Record<SettingKey, type.Any>;

/** The values stored in one layer: a missing key is inherited from the next, more general, layer. */
export const settingValuesSchema = type({
    "+": "delete",
    "amountRounding?": settingValueSchemas.amountRounding
});

export type SettingValues = typeof settingValuesSchema.infer;

/** The effective value of every setting, once the layers are resolved. */
export const effectiveSettingsSchema = type({
    "+": "delete",
    amountRounding: settingValueSchemas.amountRounding
});

export type EffectiveSettings = typeof effectiveSettingsSchema.infer;

/** The code defaults: the last layer, used when no stored layer sets a key. */
export const SETTING_DEFAULTS: EffectiveSettings = {
    amountRounding: "exact"
};
