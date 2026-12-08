import { templateVersionConflictResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../../../../../common/http/create-ark-dto";

/** Body of the 409 `TEMPLATE_VERSION_CONFLICT`: the current version, to reload. */
export class TemplateVersionConflictResponseDto extends createArkResponseDto(templateVersionConflictResponseSchema) {}
