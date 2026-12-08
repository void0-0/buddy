import { accountSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class AccountDto extends createArkResponseDto(accountSchema) {}
