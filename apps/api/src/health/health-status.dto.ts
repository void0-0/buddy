import { healthStatusSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../common/http/create-ark-dto";

export class HealthStatusDto extends createArkResponseDto(healthStatusSchema) {}
