import { updateIncomeRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateIncomeDto extends createArkDto(updateIncomeRequestSchema) {}
