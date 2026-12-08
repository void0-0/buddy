import { updateFixedExpenseRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateFixedExpenseDto extends createArkDto(updateFixedExpenseRequestSchema) {}
