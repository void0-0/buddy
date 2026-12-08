import type { OpenAPIObject, SchemaObject } from "@nestjs/swagger";
import { isDefined } from "@recursyve/nice-ts-utils";

import { ARK_DTO_SCHEMA_EXTENSION } from "../http/create-ark-dto";

/**
 * Replaces each component that `@nestjs/swagger` built for an ArkType DTO with the exact JSON Schema carried by its
 * {@link ARK_DTO_SCHEMA_EXTENSION} extension.
 */
export function applyArkDtoSchemas(document: OpenAPIObject): OpenAPIObject {
    const schemas = document.components?.schemas ?? {};
    for (const [name, component] of Object.entries(schemas)) {
        const exact = (component as Record<string, unknown>)[ARK_DTO_SCHEMA_EXTENSION] as SchemaObject | undefined;
        if (isDefined(exact)) {
            schemas[name] = exact;
        }
    }

    return document;
}
