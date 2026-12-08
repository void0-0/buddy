import { Module } from "@nestjs/common";

import { MonthlyBudgetSharedModule } from "../shared/monthly-budget-shared.module";
import { BudgetMonthsService } from "./application/services/budget-months.service";
import { BudgetMonthGenerationTask } from "./application/tasks/budget-month-generation.task";
import { BudgetMonthsController } from "./http/budget-months.controller";
import { SequelizeBudgetMonthsModule } from "./infrastructure/sequelize/sequelize-budget-months.module";

/**
 * The budget months of the monthly budget: snapshots of the template to tick, generated on demand and by the daily
 * {@link BudgetMonthGenerationTask}, which also archives the completed past months. They read the template through
 * the global `MonthlyBudgetStateReader`.
 */
@Module({
    imports: [SequelizeBudgetMonthsModule, MonthlyBudgetSharedModule],
    controllers: [BudgetMonthsController],
    providers: [BudgetMonthsService, BudgetMonthGenerationTask]
})
export class BudgetMonthsModule {}
