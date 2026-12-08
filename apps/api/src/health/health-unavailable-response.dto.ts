import { healthUnavailableResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../common/http/create-ark-dto";

export class HealthUnavailableResponseDto extends createArkResponseDto(healthUnavailableResponseSchema) {}
