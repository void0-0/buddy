import { createAccountRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class CreateAccountDto extends createArkDto(createAccountRequestSchema) {}
