import { SETTING_KEYS } from "@buddy/contracts";
import type { EffectiveSettings } from "@buddy/contracts";

/** Whether two sets of effective settings have the same value for every key. */
export function sameSettings(a: EffectiveSettings, b: EffectiveSettings): boolean {
    return SETTING_KEYS.every((key) => a[key] === b[key]);
}
