import { Global, Module } from "@nestjs/common";

import { MonthlyBudgetStateReader } from "../../../common/settings/monthly-budget-state-reader";
import { SequelizeExpensesModule } from "../expenses/infrastructure/sequelize/sequelize-expenses.module";
import { SequelizeIncomesModule } from "../incomes/infrastructure/sequelize/sequelize-incomes.module";
import { TemplateStateReader } from "./application/ports/template-state-reader";
import { EmptyTemplateStateReader } from "./infrastructure/empty-template-state-reader";
import { RepositoryMonthlyBudgetStateReader } from "./infrastructure/repository-monthly-budget-state-reader";

/**
 * Binds the {@link MonthlyBudgetStateReader} port (`common/settings`) the settings module previews the rounding impact
 * with. Global, so the settings module gets it without importing the monthly budget.
 */
@Global()
@Module({
    imports: [SequelizeIncomesModule, SequelizeExpensesModule],
    providers: [
        { provide: MonthlyBudgetStateReader, useClass: RepositoryMonthlyBudgetStateReader },
        // Provisional: the template domain binds the adapter reading the stored template.
        { provide: TemplateStateReader, useClass: EmptyTemplateStateReader }
    ],
    exports: [MonthlyBudgetStateReader]
})
export class MonthlyBudgetStateModule {}
