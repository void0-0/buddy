import { Module } from "@nestjs/common";

import { MonthlyBudgetSharedModule } from "../shared/monthly-budget-shared.module";
import { IncomesService } from "./application/services/incomes.service";
import { IncomesController } from "./http/incomes.controller";
import { SequelizeIncomesModule } from "./infrastructure/sequelize/sequelize-incomes.module";

@Module({
    imports: [SequelizeIncomesModule, MonthlyBudgetSharedModule],
    controllers: [IncomesController],
    providers: [IncomesService],
    exports: [IncomesService]
})
export class IncomesModule {}
