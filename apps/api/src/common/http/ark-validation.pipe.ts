import { VALIDATION_FAILED } from "@buddy/contracts";
import type { ValidationErrorResponse } from "@buddy/contracts";
import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { ArgumentMetadata, PipeTransform } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { toValidationIssues } from "../validation/to-validation-issues";
import { isArkDtoClass } from "./create-ark-dto";

const VALIDATED_SOURCES = new Set<ArgumentMetadata["type"]>(["body", "param", "query"]);

const SOURCE_LABELS: Record<string, string> = { body: "request body", param: "route parameters", query: "query" };

const DECORATOR_NAMES: Record<string, string> = { body: "Body", param: "Param", query: "Query" };

/**
 * Global pipe validating every `@Body()`, `@Query()` and `@Param()` value typed with a DTO created by `createArkDto`.
 * It returns the value produced by the schema (undeclared keys removed, morphs applied), or answers 422 with a
 * {@link ValidationErrorResponse}. A whole body, query or params object typed otherwise is a programming error and
 * fails with a 500; named fields (`@Param("id")`) and custom decorators pass through.
 */
@Injectable()
export class ArkValidationPipe implements PipeTransform<unknown> {
    public transform(value: unknown, metadata: ArgumentMetadata): unknown {
        // A named field (`@Param("id")`) and custom decorators are not validated here.
        if (!VALIDATED_SOURCES.has(metadata.type) || isDefined(metadata.data)) {
            return value;
        }

        // A whole body, query or params object must be typed with an ArkType DTO, or the route would skip validation.
        if (!isArkDtoClass(metadata.metatype)) {
            throw new Error(
                `@${DECORATOR_NAMES[metadata.type]}() is typed with ${metadata.metatype?.name ?? "no class"}, not a ` +
                    "DTO created by createArkDto: the value cannot be validated"
            );
        }

        const result: unknown = metadata.metatype.arkSchema(value);
        if (result instanceof type.errors) {
            const response: ValidationErrorResponse = {
                code: VALIDATION_FAILED,
                issues: toValidationIssues(result),
                message: `Invalid ${SOURCE_LABELS[metadata.type] ?? metadata.type}: ${result.summary}`
            };
            throw new UnprocessableEntityException(response);
        }

        return result;
    }
}
