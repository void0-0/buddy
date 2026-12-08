import { templateUpdateInvalidResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

/** Body of the 422 `TEMPLATE_UPDATE_INVALID`: the lines, shares and contributions the template does not plan. */
export class TemplateUpdateInvalidResponseDto extends createArkResponseDto(templateUpdateInvalidResponseSchema) {}
