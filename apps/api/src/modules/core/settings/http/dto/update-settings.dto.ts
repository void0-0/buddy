import { updateSettingsRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateSettingsDto extends createArkDto(updateSettingsRequestSchema) {}
