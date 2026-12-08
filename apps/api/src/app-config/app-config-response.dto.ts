import { appConfigResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../common/http/create-ark-dto";

export class AppConfigResponseDto extends createArkResponseDto(appConfigResponseSchema) {}
