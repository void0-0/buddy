import { roundingImpactResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class RoundingImpactResponseDto extends createArkResponseDto(roundingImpactResponseSchema) {}
