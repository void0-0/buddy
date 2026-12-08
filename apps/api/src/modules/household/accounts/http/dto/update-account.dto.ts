import { updateAccountRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateAccountDto extends createArkDto(updateAccountRequestSchema) {}
