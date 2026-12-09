import { Global, Module } from "@nestjs/common";

import { MonthlyBudgetStateReader } from "../../../common/settings/monthly-budget-state-reader";
import { SequelizeExpensesModule } from "../expenses/infrastructure/sequelize/sequelize-expenses.module";
import { SequelizeIncomesModule } from "../incomes/infrastructure/sequelize/sequelize-incomes.module";
import { MonthlyBudgetResourcesReader } from "../shared/application/ports/monthly-budget-resources-reader";
import { MonthlyBudgetSharedModule } from "../shared/monthly-budget-shared.module";
import { TemplateModule } from "../template/template.module";
import { MonthlyBudgetRoundingRewriter } from "./application/services/monthly-budget-rounding-rewriter.service";
import { RepositoryMonthlyBudgetResourcesReader } from "./infrastructure/repository-monthly-budget-resources-reader";
import { RepositoryMonthlyBudgetStateReader } from "./infrastructure/repository-monthly-budget-state-reader";

/**
 * Binds the {@link MonthlyBudgetStateReader} port (`common/settings`) the settings module previews the rounding impact
 * with and the budget months generate from, and the {@link MonthlyBudgetResourcesReader} port (monthly-budget
 * `shared`) the template reads the household's resources with. The template comes from the `TemplateStateReader`
 * the template module exports. Global, so the settings module gets it without importing the monthly budget. It also
 * holds the {@link MonthlyBudgetRoundingRewriter}, which rounds a household's amounts when its effective rounding
 * changes.
 */
@Global()
@Module({
    imports: [SequelizeIncomesModule, SequelizeExpensesModule, TemplateModule, MonthlyBudgetSharedModule],
    providers: [
        MonthlyBudgetRoundingRewriter,
        { provide: MonthlyBudgetStateReader, useClass: RepositoryMonthlyBudgetStateReader },
        { provide: MonthlyBudgetResourcesReader, useClass: RepositoryMonthlyBudgetResourcesReader }
    ],
    exports: [MonthlyBudgetResourcesReader, MonthlyBudgetStateReader]
})
export class MonthlyBudgetStateModule {}
