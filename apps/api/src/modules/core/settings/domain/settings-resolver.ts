import type { EffectiveSettings, SettingKey, SettingValues } from "@buddy/contracts";
import { SETTING_DEFAULTS, SETTING_KEYS } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

/**
 * Resolves the effective settings from an ordered list of layers, the most specific first (module, then app), the
 * code defaults being the last layer. Each key takes its value from the first layer that sets it. Adding a layer
 * (such as a household layer) only changes the list given, never the consumers.
 */
export class SettingsResolver {
    constructor(private readonly defaults: EffectiveSettings = SETTING_DEFAULTS) {}

    public resolve(layers: readonly SettingValues[]): EffectiveSettings {
        let effective: EffectiveSettings = { ...this.defaults };
        for (const key of SETTING_KEYS) {
            effective = resolveKey(effective, layers, key);
        }
        return effective;
    }
}

function resolveKey(
    effective: EffectiveSettings,
    layers: readonly SettingValues[],
    key: SettingKey
): EffectiveSettings {
    const value = layers.map((layer) => layer[key]).find(isDefined);
    return isDefined(value) ? { ...effective, [key]: value } : effective;
}
