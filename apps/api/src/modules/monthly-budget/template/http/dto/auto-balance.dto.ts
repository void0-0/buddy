import { autoBalanceRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class AutoBalanceDto extends createArkDto(autoBalanceRequestSchema) {}
