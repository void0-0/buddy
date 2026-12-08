import { budgetMonthParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

/** `/api/households/:householdId/monthly-budget/months/:month` params. */
export class BudgetMonthParamsDto extends createArkDto(budgetMonthParamsSchema) {}
