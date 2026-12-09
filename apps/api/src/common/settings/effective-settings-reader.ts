import type { EffectiveSettings, SettingScope } from "@buddy/contracts";

import type { LockingRepositoryOptions } from "../persistence/repository-options";

/**
 * Reads the effective settings of a scope (port, bound to `SettingsService` by the global `SettingsAccessModule` of
 * `modules/core/settings`), so the modules that apply a setting (the monthly budget's `amountRounding`...) never
 * import the settings module.
 */
export abstract class EffectiveSettingsReader {
    /**
     * The effective settings of `scope`: its layer, then the more general ones, then the code defaults. With
     * `options.transaction` and `options.lock`, the rows of every layer read stay locked until the end of the
     * transaction: an amount write reads them `FOR SHARE`, so a concurrent change of the setting (which locks its layer
     * `FOR UPDATE` and rewrites the amounts) runs entirely before or after it.
     */
    public abstract effective(scope: SettingScope, options?: LockingRepositoryOptions): Promise<EffectiveSettings>;
}
