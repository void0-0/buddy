import { Module } from "@nestjs/common";

import { HouseholdsModule } from "../households/households.module";
import { MonthlyBudgetStateReader } from "./application/ports/monthly-budget-state-reader";
import { RoundingImpactService } from "./application/services/rounding-impact.service";
import { SettingsService } from "./application/services/settings.service";
import { SettingsController } from "./http/settings.controller";
import { EmptyMonthlyBudgetStateReader } from "./infrastructure/monthly-budget/empty-monthly-budget-state-reader";
import { SequelizeSettingsModule } from "./infrastructure/sequelize/sequelize-settings.module";

@Module({
    imports: [SequelizeSettingsModule, HouseholdsModule],
    controllers: [SettingsController],
    providers: [
        SettingsService,
        RoundingImpactService,
        // Provisional: the monthly budget module provides the adapter reading its incomes, expenses and template.
        { provide: MonthlyBudgetStateReader, useClass: EmptyMonthlyBudgetStateReader }
    ],
    exports: [SettingsService]
})
export class SettingsModule {}
