import { settingsResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

export class SettingsResponseDto extends createArkResponseDto(settingsResponseSchema) {}
