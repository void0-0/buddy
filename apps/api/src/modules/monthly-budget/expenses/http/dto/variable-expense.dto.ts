import { variableExpenseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class VariableExpenseDto extends createArkResponseDto(variableExpenseSchema) {}
