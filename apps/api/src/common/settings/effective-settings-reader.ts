import type { EffectiveSettings, SettingScope } from "@buddy/contracts";

/**
 * Reads the effective settings of a scope (port, bound to `SettingsService` by the global `SettingsAccessModule` of
 * `modules/core/settings`), so the modules that apply a setting (the monthly budget's `amountRounding`...) never
 * import the settings module.
 */
export abstract class EffectiveSettingsReader {
    /** The effective settings of `scope`: its layer, then the more general ones, then the code defaults. */
    public abstract effective(scope: SettingScope): Promise<EffectiveSettings>;
}
