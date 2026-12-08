import { updateTemplateRequestSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class UpdateTemplateDto extends createArkDto(updateTemplateRequestSchema) {}
