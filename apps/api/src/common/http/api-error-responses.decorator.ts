import { applyDecorators } from "@nestjs/common";
import {
    ApiConflictResponse,
    ApiNotFoundResponse,
    ApiUnprocessableEntityResponse,
    getSchemaPath
} from "@nestjs/swagger";

import { DomainErrorKind } from "../domain/exceptions/domain.exception";
import { DomainErrorResponseDto } from "./dto/domain-error-response.dto";
import { ValidationErrorResponseDto } from "./dto/validation-error-response.dto";

/**
 * Documents the error responses of a route: always the 422 of an invalid request, plus the domain errors it can raise
 * (404, 409, and 422 for a rule violation, which then documents both 422 bodies). Every route uses it, so the error
 * models reach the generated client.
 *
 * ```ts
 * @ApiErrorResponses(DomainErrorKind.NotFound, DomainErrorKind.Conflict)
 * ```
 */
export function ApiErrorResponses(...kinds: DomainErrorKind[]): ClassDecorator & MethodDecorator {
    const decorators: (ClassDecorator | MethodDecorator)[] = [];

    if (kinds.includes(DomainErrorKind.NotFound)) {
        decorators.push(
            ApiNotFoundResponse({ description: "The resource does not exist.", type: DomainErrorResponseDto })
        );
    }
    if (kinds.includes(DomainErrorKind.Conflict)) {
        decorators.push(
            ApiConflictResponse({
                description: "The operation conflicts with the current state.",
                type: DomainErrorResponseDto
            })
        );
    }

    if (kinds.includes(DomainErrorKind.RuleViolation)) {
        decorators.push(
            ApiUnprocessableEntityResponse({
                description: "The request does not match its schema, or breaks a business rule.",
                schema: {
                    oneOf: [
                        { $ref: getSchemaPath(ValidationErrorResponseDto) },
                        { $ref: getSchemaPath(DomainErrorResponseDto) }
                    ]
                }
            })
        );
    } else {
        decorators.push(
            ApiUnprocessableEntityResponse({
                description: "The request does not match its schema.",
                type: ValidationErrorResponseDto
            })
        );
    }

    return applyDecorators(...decorators);
}
