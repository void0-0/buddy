import { roundingImpactRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class RoundingImpactRequestDto extends createArkDto(roundingImpactRequestSchema) {}
