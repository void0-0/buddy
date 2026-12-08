import type { type } from "arktype";

/** A JSON Schema (2020-12) object, as produced by ArkType and embedded in the OpenAPI 3.1 document. */
export type JsonSchemaObject = Record<string, unknown>;

/**
 * Converts an ArkType schema to the JSON Schema embedded in the OpenAPI document. JSON Schema cannot express two
 * things, which fall back to their base:
 *
 * - predicates (the date-fns calendar checks) are documented by their base, the pattern;
 * - morphs (`string.integer.parse` on a query parameter) are documented by their input, which is what a client sends.
 *
 * The `$schema` dialect marker is dropped, since OpenAPI 3.1 already uses JSON Schema 2020-12.
 */
export function toOpenApiJsonSchema(schema: type.Any): JsonSchemaObject {
    const { $schema: _dialect, ...jsonSchema } = schema.toJsonSchema({
        fallback: { morph: (ctx) => ctx.base, predicate: (ctx) => ctx.base }
    });
    return jsonSchema;
}
