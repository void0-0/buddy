import { Module } from "@nestjs/common";

import { MonthlyBudgetSharedModule } from "../shared/monthly-budget-shared.module";
import { ExpenseAccountsService } from "./application/services/expense-accounts.service";
import { FixedExpensesService } from "./application/services/fixed-expenses.service";
import { VariableExpensesService } from "./application/services/variable-expenses.service";
import { FixedExpensesController } from "./http/fixed-expenses.controller";
import { VariableExpensesController } from "./http/variable-expenses.controller";
import { SequelizeExpensesModule } from "./infrastructure/sequelize/sequelize-expenses.module";

/** The fixed and variable expenses of the monthly budget, and their link to the household's accounts. */
@Module({
    imports: [SequelizeExpensesModule, MonthlyBudgetSharedModule],
    controllers: [FixedExpensesController, VariableExpensesController],
    providers: [ExpenseAccountsService, FixedExpensesService, VariableExpensesService],
    exports: [FixedExpensesService, VariableExpensesService]
})
export class ExpensesModule {}
