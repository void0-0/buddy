import { createVariableExpenseRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateVariableExpenseDto extends createArkDto(createVariableExpenseRequestSchema) {}
