import { Module } from "@nestjs/common";

import { HouseholdsModule } from "../households/households.module";
import { EffectiveSettingsChangesService } from "./application/services/effective-settings-changes.service";
import { RoundingImpactService } from "./application/services/rounding-impact.service";
import { SettingsService } from "./application/services/settings.service";
import { AppSettingsController } from "./http/app-settings.controller";
import { HouseholdModuleSettingsController } from "./http/household-module-settings.controller";
import { HouseholdSettingsController } from "./http/household-settings.controller";
import { SequelizeSettingsModule } from "./infrastructure/sequelize/sequelize-settings.module";

/**
 * The layered settings: the global layer, each household's layer and the layer of each module in a household. Other
 * modules read the effective settings through the `EffectiveSettingsReader` port and follow their changes through the
 * `EffectiveSettingsChangeHooks` registry, both bound by `SettingsAccessModule`. The rounding impact preview reads each
 * household through the `MonthlyBudgetStateReader` port, bound by the monthly budget module.
 */
@Module({
    imports: [SequelizeSettingsModule, HouseholdsModule],
    controllers: [AppSettingsController, HouseholdSettingsController, HouseholdModuleSettingsController],
    providers: [EffectiveSettingsChangesService, SettingsService, RoundingImpactService],
    exports: [SettingsService]
})
export class SettingsModule {}
