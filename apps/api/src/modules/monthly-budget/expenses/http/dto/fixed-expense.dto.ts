import { fixedExpenseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class FixedExpenseDto extends createArkResponseDto(fixedExpenseSchema) {}
