import { updateBudgetMonthLineRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateBudgetMonthLineDto extends createArkDto(updateBudgetMonthLineRequestSchema) {}
