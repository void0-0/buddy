import { accountInUseResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

/** Body of the 409 `ACCOUNT_IN_USE`: the expenses that still use the account. */
export class AccountInUseResponseDto extends createArkResponseDto(accountInUseResponseSchema) {}
