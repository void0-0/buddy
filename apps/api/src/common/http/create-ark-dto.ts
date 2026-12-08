import { ApiExtension, ApiProperty } from "@nestjs/swagger";
import type { ApiPropertyOptions } from "@nestjs/swagger";
import type { type } from "arktype";

import { toOpenApiJsonSchema } from "../openapi/ark-json-schema";
import type { JsonSchemaObject } from "../openapi/ark-json-schema";

/**
 * OpenAPI extension that carries the exact JSON Schema of an ArkType DTO. `@nestjs/swagger` copies class extensions
 * into the component it builds for the DTO (subclasses included); {@link applyArkDtoSchemas} then replaces that
 * component with the schema.
 */
export const ARK_DTO_SCHEMA_EXTENSION = "x-ark-dto-schema";

/** A DTO class created by {@link createArkDto}: its instances have the output type of the schema. */
export interface ArkDtoClass<S extends type.Any = type.Any> {
    readonly arkSchema: S;

    new (): S["infer"];
}

/**
 * Creates the base class of a request or response DTO from an ArkType object schema:
 *
 * ```ts
 * export class CreateHouseholdDto extends createArkDto(createHouseholdRequestSchema) {}
 * ```
 *
 * The global `ArkValidationPipe` validates `@Body`, `@Query` and `@Param` values typed with such a class, and the
 * OpenAPI document describes it with the schema's exact JSON Schema.
 */
export function createArkDto<S extends type.Any>(schema: S): ArkDtoClass<S> {
    const jsonSchema = toOpenApiJsonSchema(schema);
    if (jsonSchema.type !== "object") {
        throw new TypeError(`createArkDto expects an object schema, got ${schema.expression}`);
    }

    @ApiExtension(ARK_DTO_SCHEMA_EXTENSION, jsonSchema)
    class ArkDto {
        public static readonly arkSchema = schema;
    }

    // Property metadata lets @nestjs/swagger list the fields of a @Query or @Param DTO as separate parameters.
    const required = new Set(Array.isArray(jsonSchema.required) ? jsonSchema.required : []);
    const properties = (jsonSchema.properties ?? {}) as Record<string, JsonSchemaObject>;
    for (const [key, property] of Object.entries(properties)) {
        ApiProperty(toPropertyOptions(property, required.has(key)))(ArkDto.prototype, key);
    }

    return ArkDto as ArkDtoClass<S>;
}

/**
 * {@link createArkDto} for a response body. A response schema must not contain morphs: the OpenAPI document
 * describes morphs by their input, which is right for requests but would misdescribe what the API sends. It throws
 * when the schema has one.
 */
export function createArkResponseDto<S extends type.Any>(schema: S): ArkDtoClass<S> {
    try {
        schema.toJsonSchema({ fallback: { predicate: (ctx) => ctx.base } });
    } catch (error) {
        throw new TypeError(`A response DTO schema must not contain morphs: ${schema.expression}`, { cause: error });
    }

    return createArkDto(schema);
}

export function isArkDtoClass(value: unknown): value is ArkDtoClass {
    return typeof value === "function" && "arkSchema" in value && typeof value.arkSchema === "function";
}

const JSON_TYPES = ["array", "boolean", "integer", "null", "number", "object", "string"] as const;

type JsonType = (typeof JSON_TYPES)[number];

function isJsonType(value: unknown): value is JsonType {
    return JSON_TYPES.some((jsonType) => jsonType === value);
}

/**
 * The single JSON type of a property, which @nestjs/swagger needs: the declared type, or the first non-null branch
 * of a union (`string | null`), else `object`. The exact schema still comes from the extension.
 */
function primitiveTypeOf(property: JsonSchemaObject): JsonType {
    if (isJsonType(property.type)) {
        return property.type;
    }

    const branches = Array.isArray(property.anyOf) ? (property.anyOf as JsonSchemaObject[]) : [];
    const branchType = branches.map((branch) => branch.type).find((value) => value !== "null");

    return isJsonType(branchType) ? branchType : "object";
}

function toPropertyOptions(property: JsonSchemaObject, required: boolean): ApiPropertyOptions {
    return { ...property, required, type: primitiveTypeOf(property) } as ApiPropertyOptions;
}
