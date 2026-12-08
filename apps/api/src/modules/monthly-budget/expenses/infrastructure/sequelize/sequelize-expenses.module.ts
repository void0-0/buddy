import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { FixedExpenseRepository } from "../../application/repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../../application/repositories/variable-expense.repository";
import { SequelizeFixedExpense } from "./models/fixed-expense.model";
import { SequelizeVariableExpense } from "./models/variable-expense.model";
import { SequelizeFixedExpenseRepository } from "./repositories/sequelize-fixed-expense.repository";
import { SequelizeVariableExpenseRepository } from "./repositories/sequelize-variable-expense.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeFixedExpense, SequelizeVariableExpense])],
    providers: [
        { provide: FixedExpenseRepository, useClass: SequelizeFixedExpenseRepository },
        { provide: VariableExpenseRepository, useClass: SequelizeVariableExpenseRepository }
    ],
    exports: [FixedExpenseRepository, VariableExpenseRepository]
})
export class SequelizeExpensesModule {}
