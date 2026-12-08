import type { SettingScope } from "@buddy/contracts";
import { APP_SETTING_SCOPE } from "@buddy/contracts";

/**
 * The stored layers a scope resolves through, the most specific first: `module:<id>` then `app` for a module, `app`
 * alone for the app. The code defaults come after the last one.
 */
export function settingLayerScopes(scope: SettingScope): SettingScope[] {
    return scope === APP_SETTING_SCOPE ? [APP_SETTING_SCOPE] : [scope, APP_SETTING_SCOPE];
}
