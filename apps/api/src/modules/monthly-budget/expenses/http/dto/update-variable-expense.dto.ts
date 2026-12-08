import { updateVariableExpenseRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateVariableExpenseDto extends createArkDto(updateVariableExpenseRequestSchema) {}
