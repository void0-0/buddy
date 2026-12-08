import { createIncomeRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateIncomeDto extends createArkDto(createIncomeRequestSchema) {}
