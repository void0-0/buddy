import type { EffectiveSettings, SettingKey } from "@buddy/contracts";

/** Changes to one settings layer: a value is stored, `null` removes the key (inherit it again), a missing key stays. */
export type SettingChanges = { [K in SettingKey]?: EffectiveSettings[K] | null };
