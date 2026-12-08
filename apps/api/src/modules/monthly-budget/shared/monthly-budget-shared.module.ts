import { Module } from "@nestjs/common";

import { ExpenseSyncHooks } from "./application/registries/expense-sync-hooks";
import { IncomeChangeHooks } from "./application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "./application/registries/income-deletion-cascade";
import { MonthlyBudgetRoundingService } from "./application/services/monthly-budget-rounding.service";

/**
 * What the monthly budget domains share: the rounding rule applied to their amounts, and the registries through which
 * the expenses and incomes domains notify the template (a single instance, whatever imports the module).
 */
@Module({
    providers: [ExpenseSyncHooks, IncomeChangeHooks, IncomeDeletionCascade, MonthlyBudgetRoundingService],
    exports: [ExpenseSyncHooks, IncomeChangeHooks, IncomeDeletionCascade, MonthlyBudgetRoundingService]
})
export class MonthlyBudgetSharedModule {}
