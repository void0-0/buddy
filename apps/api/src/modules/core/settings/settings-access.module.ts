import { Global, Module } from "@nestjs/common";

import { EffectiveSettingsChangeHooks } from "../../../common/settings/effective-settings-change-hooks";
import { EffectiveSettingsReader } from "../../../common/settings/effective-settings-reader";
import { SettingsService } from "./application/services/settings.service";
import { SettingsModule } from "./settings.module";

/**
 * Binds the {@link EffectiveSettingsReader} port and the {@link EffectiveSettingsChangeHooks} registry
 * (`common/settings`), available everywhere, so the modules applying a setting never import the settings module. Only
 * the port and the registry are global, never the concrete `SettingsService` (which runs the registry's handlers).
 */
@Global()
@Module({
    imports: [SettingsModule],
    providers: [EffectiveSettingsChangeHooks, { provide: EffectiveSettingsReader, useExisting: SettingsService }],
    exports: [EffectiveSettingsChangeHooks, EffectiveSettingsReader]
})
export class SettingsAccessModule {}
