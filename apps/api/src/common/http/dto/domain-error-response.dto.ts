import { domainErrorResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../create-ark-dto";

/** OpenAPI description of the body of a 404, 409 or 422 caused by a domain rule. */
export class DomainErrorResponseDto extends createArkResponseDto(domainErrorResponseSchema) {}
