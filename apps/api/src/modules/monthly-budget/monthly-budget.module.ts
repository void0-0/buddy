import { Module } from "@nestjs/common";

import { ExpensesModule } from "./expenses/expenses.module";
import { IncomesModule } from "./incomes/incomes.module";
import { MonthlyBudgetStateModule } from "./state/monthly-budget-state.module";

/**
 * The monthly budget module (`monthly-budget`): incomes and expenses, and the state the settings module previews the
 * rounding impact with. Its routes live under `/api/households/:householdId/monthly-budget/...`.
 */
@Module({
    imports: [IncomesModule, ExpensesModule, MonthlyBudgetStateModule]
})
export class MonthlyBudgetModule {}
