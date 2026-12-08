import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { BudgetMonthRepository } from "../../application/repositories/budget-month.repository";
import { SequelizeBudgetMonthLine } from "./models/budget-month-line.model";
import { SequelizeBudgetMonthPaycheck } from "./models/budget-month-paycheck.model";
import { SequelizeBudgetMonth } from "./models/budget-month.model";
import { SequelizeBudgetMonthRepository } from "./repositories/sequelize-budget-month.repository";

@Module({
    imports: [
        SequelizeModule.forFeature([SequelizeBudgetMonth, SequelizeBudgetMonthPaycheck, SequelizeBudgetMonthLine])
    ],
    providers: [{ provide: BudgetMonthRepository, useClass: SequelizeBudgetMonthRepository }],
    exports: [BudgetMonthRepository]
})
export class SequelizeBudgetMonthsModule {}
