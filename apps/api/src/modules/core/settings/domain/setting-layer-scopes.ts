import type { SettingScope } from "@buddy/contracts";
import { APP_SETTING_SCOPE, householdSettingScope, parseSettingScope } from "@buddy/contracts";

/**
 * The stored layers a scope resolves through, the most specific first: `household:<id>:module:<module>` then
 * `household:<id>` then `app` for a household's module, `household:<id>` then `app` for a household, `app` alone for
 * the app. The code defaults come after the last one.
 */
export function settingLayerScopes(scope: SettingScope): SettingScope[] {
    const parsed = parseSettingScope(scope);
    switch (parsed.kind) {
        case "app": {
            return [APP_SETTING_SCOPE];
        }
        case "household": {
            return [scope, APP_SETTING_SCOPE];
        }
        case "householdModule": {
            return [scope, householdSettingScope(parsed.householdId), APP_SETTING_SCOPE];
        }
    }
}
