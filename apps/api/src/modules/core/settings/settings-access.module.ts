import { Global, Module } from "@nestjs/common";

import { EffectiveSettingsReader } from "../../../common/settings/effective-settings-reader";
import { SettingsService } from "./application/services/settings.service";
import { SettingsModule } from "./settings.module";

/**
 * Binds the {@link EffectiveSettingsReader} port (`common/settings`), available everywhere, so the modules applying a
 * setting never import the settings module. Only the port is global, never the concrete `SettingsService`.
 */
@Global()
@Module({
    imports: [SettingsModule],
    providers: [{ provide: EffectiveSettingsReader, useExisting: SettingsService }],
    exports: [EffectiveSettingsReader]
})
export class SettingsAccessModule {}
