import { autoBalanceProposalSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class AutoBalanceProposalDto extends createArkResponseDto(autoBalanceProposalSchema) {}
