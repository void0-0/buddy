import { validationErrorResponseSchema } from "@buddy/contracts";

import { createArkResponseDto } from "../create-ark-dto";

/** OpenAPI description of the body of a 422 caused by a request that does not match its schema. */
export class ValidationErrorResponseDto extends createArkResponseDto(validationErrorResponseSchema) {}
