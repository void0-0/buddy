import { type } from "arktype";

import { UnableToTransformToDomainException } from "./unable-to-transform-to-domain.exception";

/**
 * Validates a JSON column read from the database against its ArkType schema, for the `sequelizeToXDomain` mappers.
 * Returns the parsed value, or throws {@link UnableToTransformToDomainException} naming the column.
 */
export function parseJsonColumn<S extends type.Any>(schema: S, value: unknown, column: string): S["infer"] {
    const parsed: unknown = schema(value);
    if (parsed instanceof type.errors) {
        throw new UnableToTransformToDomainException(`Invalid JSON column ${column}: ${parsed.summary}`);
    }

    return parsed;
}
