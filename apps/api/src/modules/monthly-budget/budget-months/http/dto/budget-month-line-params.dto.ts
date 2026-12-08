import { budgetMonthLineParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

/** `/api/households/:householdId/monthly-budget/months/:month/lines/:id` params. */
export class BudgetMonthLineParamsDto extends createArkDto(budgetMonthLineParamsSchema) {}
