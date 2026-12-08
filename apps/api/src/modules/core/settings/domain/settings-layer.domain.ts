import type { SettingKey, SettingScope, SettingValues } from "@buddy/contracts";
import { SETTING_KEYS } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import type { SettingChanges } from "./types/setting-changes.type";

/** The values stored in one settings layer (`app`, `module:<id>`). A missing key is inherited from the next layer. */
export class SettingsLayer {
    public scope!: SettingScope;
    public values!: SettingValues;

    public static empty(scope: SettingScope): SettingsLayer {
        return SettingsLayer.of(scope, {});
    }

    public static of(scope: SettingScope, values: SettingValues): SettingsLayer {
        return Object.assign(new SettingsLayer(), { scope, values });
    }

    /**
     * The part of `changes` that actually changes the layer: values different from the stored ones, and `null` for
     * stored keys only. Empty when the changes would leave the layer as it is.
     */
    public changesFrom(changes: SettingChanges): SettingChanges {
        let effective: SettingChanges = {};
        for (const key of SETTING_KEYS) {
            effective = keepChange(effective, this.values, changes, key);
        }
        return effective;
    }

    /** The layer once `changes` are applied: given values are stored, `null` removes a key, missing keys stay. */
    public withChanges(changes: SettingChanges): SettingsLayer {
        let values: SettingValues = { ...this.values };
        for (const key of SETTING_KEYS) {
            values = applyChange(values, changes, key);
        }
        return SettingsLayer.of(this.scope, values);
    }
}

function applyChange(values: SettingValues, changes: SettingChanges, key: SettingKey): SettingValues {
    const value = changes[key];
    if (value === null) {
        const { [key]: _removed, ...rest } = values;
        return rest;
    }
    return isDefined(value) ? { ...values, [key]: value } : values;
}

function keepChange(
    effective: SettingChanges,
    values: SettingValues,
    changes: SettingChanges,
    key: SettingKey
): SettingChanges {
    const value = changes[key];
    if (value === null) {
        return isDefined(values[key]) ? { ...effective, [key]: null } : effective;
    }
    return isDefined(value) && value !== values[key] ? { ...effective, [key]: value } : effective;
}
