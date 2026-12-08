import { budgetMonthDetailSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class BudgetMonthDetailDto extends createArkResponseDto(budgetMonthDetailSchema) {}
