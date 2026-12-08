import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { IncomeRepository } from "../../application/repositories/income.repository";
import { SequelizeIncome } from "./models/income.model";
import { SequelizeIncomeRepository } from "./repositories/sequelize-income.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeIncome])],
    providers: [{ provide: IncomeRepository, useClass: SequelizeIncomeRepository }],
    exports: [IncomeRepository]
})
export class SequelizeIncomesModule {}
