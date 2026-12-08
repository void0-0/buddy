import { budgetMonthListResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class BudgetMonthListResponseDto extends createArkResponseDto(budgetMonthListResponseSchema) {}
