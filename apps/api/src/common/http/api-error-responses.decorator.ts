import { applyDecorators } from "@nestjs/common";
import {
    ApiConflictResponse,
    ApiExtraModels,
    ApiNotFoundResponse,
    ApiUnprocessableEntityResponse,
    getSchemaPath
} from "@nestjs/swagger";
import type { ApiResponseOptions } from "@nestjs/swagger";

import { DomainErrorKind } from "../domain/exceptions/domain.exception";
import type { ArkDtoClass } from "./create-ark-dto";
import { DomainErrorResponseDto } from "./dto/domain-error-response.dto";
import { ValidationErrorResponseDto } from "./dto/validation-error-response.dto";

/**
 * A domain error of a route whose body carries details (`DomainException.toResponse()` overridden): the error kind
 * and the response DTO of its contracts schema. Built with {@link withErrorBody}.
 */
export interface DomainErrorBody {
    readonly kind: DomainErrorKind;
    readonly type: ArkDtoClass;
}

/**
 * Documents the error responses of a route: always the 422 of an invalid request, plus the domain errors it can raise
 * (404, 409, and 422 for a rule violation, which then documents both 422 bodies). Every route uses it, so the error
 * models reach the generated client. An error whose body carries details is listed with {@link withErrorBody}: its
 * kind is documented, and its body is added to the generic one (`anyOf`, since the generic body also matches it).
 *
 * ```ts
 * @ApiErrorResponses(DomainErrorKind.NotFound, withErrorBody(DomainErrorKind.Conflict, AccountInUseResponseDto))
 * ```
 */
export function ApiErrorResponses(...errors: (DomainErrorBody | DomainErrorKind)[]): ClassDecorator & MethodDecorator {
    const kinds = new Set(errors.map((error) => (typeof error === "string" ? error : error.kind)));
    const bodies = errors.filter((error): error is DomainErrorBody => typeof error !== "string");
    const bodiesOf = (kind: DomainErrorKind): ArkDtoClass[] =>
        bodies.filter((body) => body.kind === kind).map((body) => body.type);

    const decorators: (ClassDecorator | MethodDecorator)[] = [];
    if (bodies.length > 0) {
        decorators.push(ApiExtraModels(...bodies.map((body) => body.type)));
    }

    if (kinds.has(DomainErrorKind.NotFound)) {
        decorators.push(
            ApiNotFoundResponse(domainResponse("The resource does not exist.", bodiesOf(DomainErrorKind.NotFound)))
        );
    }
    if (kinds.has(DomainErrorKind.Conflict)) {
        decorators.push(
            ApiConflictResponse(
                domainResponse("The operation conflicts with the current state.", bodiesOf(DomainErrorKind.Conflict))
            )
        );
    }

    if (kinds.has(DomainErrorKind.RuleViolation)) {
        const detailed = bodiesOf(DomainErrorKind.RuleViolation).map((type) => ({ $ref: getSchemaPath(type) }));
        const branches = [
            { $ref: getSchemaPath(ValidationErrorResponseDto) },
            { $ref: getSchemaPath(DomainErrorResponseDto) },
            ...detailed
        ];
        decorators.push(
            ApiUnprocessableEntityResponse({
                description: "The request does not match its schema, or breaks a business rule.",
                schema: detailed.length > 0 ? { anyOf: branches } : { oneOf: branches }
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

/** Documents a domain error body with details, next to the generic body of its kind (see {@link ApiErrorResponses}). */
export function withErrorBody(kind: DomainErrorKind, type: ArkDtoClass): DomainErrorBody {
    return { kind, type };
}

/** A 404 or 409: the generic domain error body, or any of the detailed bodies of the route. */
function domainResponse(description: string, detailed: ArkDtoClass[]): ApiResponseOptions {
    if (detailed.length === 0) {
        return { description, type: DomainErrorResponseDto };
    }
    return {
        description,
        schema: {
            anyOf: [DomainErrorResponseDto, ...detailed].map((type) => ({ $ref: getSchemaPath(type) }))
        }
    };
}
