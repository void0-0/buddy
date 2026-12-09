import { Module } from "@nestjs/common";

import { ExpenseSyncHooks } from "./application/registries/expense-sync-hooks";
import { IncomeChangeHooks } from "./application/registries/income-change-hooks";
import { IncomeDeletionCascade } from "./application/registries/income-deletion-cascade";
import { MonthlyBudgetRoundingAppliers } from "./application/registries/monthly-budget-rounding-appliers";
import { MonthlyBudgetRoundingService } from "./application/services/monthly-budget-rounding.service";

/**
 * What the monthly budget domains share: the rounding rule applied to their amounts, the registries through which the
 * expenses and incomes domains notify the template, and the registry of the writers of a rounding rewrite (a single
 * instance, whatever imports the module).
 */
@Module({
    providers: [
        ExpenseSyncHooks,
        IncomeChangeHooks,
        IncomeDeletionCascade,
        MonthlyBudgetRoundingAppliers,
        MonthlyBudgetRoundingService
    ],
    exports: [
        ExpenseSyncHooks,
        IncomeChangeHooks,
        IncomeDeletionCascade,
        MonthlyBudgetRoundingAppliers,
        MonthlyBudgetRoundingService
    ]
})
export class MonthlyBudgetSharedModule {}
