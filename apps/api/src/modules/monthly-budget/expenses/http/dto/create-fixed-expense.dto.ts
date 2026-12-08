import { createFixedExpenseRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateFixedExpenseDto extends createArkDto(createFixedExpenseRequestSchema) {}
