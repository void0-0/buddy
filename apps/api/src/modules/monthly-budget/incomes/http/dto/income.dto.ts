import { incomeSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class IncomeDto extends createArkResponseDto(incomeSchema) {}
