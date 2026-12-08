import { Module } from "@nestjs/common";

import { HouseholdsModule } from "../households/households.module";
import { RoundingImpactService } from "./application/services/rounding-impact.service";
import { SettingsService } from "./application/services/settings.service";
import { SettingsController } from "./http/settings.controller";
import { SequelizeSettingsModule } from "./infrastructure/sequelize/sequelize-settings.module";

/**
 * The layered settings. Other modules read the effective settings through the `EffectiveSettingsReader` port bound by
 * `SettingsAccessModule`. The rounding impact preview reads each household through the `MonthlyBudgetStateReader`
 * port, bound by the monthly budget module.
 */
@Module({
    imports: [SequelizeSettingsModule, HouseholdsModule],
    controllers: [SettingsController],
    providers: [SettingsService, RoundingImpactService],
    exports: [SettingsService]
})
export class SettingsModule {}
