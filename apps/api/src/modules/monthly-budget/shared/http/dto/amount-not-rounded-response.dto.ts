import { amountNotRoundedResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

/** Body of the 422 `AMOUNT_NOT_ROUNDED`: the refused amount and the correction to propose. */
export class AmountNotRoundedResponseDto extends createArkResponseDto(amountNotRoundedResponseSchema) {}
