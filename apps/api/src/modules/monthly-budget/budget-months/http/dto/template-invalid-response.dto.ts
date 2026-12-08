import { templateInvalidResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

/** Body of the 409 `TEMPLATE_INVALID`: the template validation errors to fix before generating. */
export class TemplateInvalidResponseDto extends createArkResponseDto(templateInvalidResponseSchema) {}
