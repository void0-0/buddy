import { Module } from "@nestjs/common";

import { MonthlyBudgetRoundingService } from "./application/services/monthly-budget-rounding.service";

/** What the monthly budget domains share: the rounding rule applied to their amounts. */
@Module({
    providers: [MonthlyBudgetRoundingService],
    exports: [MonthlyBudgetRoundingService]
})
export class MonthlyBudgetSharedModule {}
