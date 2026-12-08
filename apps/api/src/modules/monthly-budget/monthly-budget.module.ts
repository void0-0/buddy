import { Module } from "@nestjs/common";

import { BudgetMonthsModule } from "./budget-months/budget-months.module";
import { ExpensesModule } from "./expenses/expenses.module";
import { IncomesModule } from "./incomes/incomes.module";
import { MonthlyBudgetStateModule } from "./state/monthly-budget-state.module";
import { TemplateModule } from "./template/template.module";

/**
 * The monthly budget module (`monthly-budget`): incomes and expenses, the template that plans them, the budget months
 * generated from it, and the state the settings module previews the rounding impact with. Its routes live under
 * `/api/households/:householdId/monthly-budget/...`.
 */
@Module({
    imports: [IncomesModule, ExpensesModule, TemplateModule, BudgetMonthsModule, MonthlyBudgetStateModule]
})
export class MonthlyBudgetModule {}
