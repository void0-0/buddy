import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { OpenAPIObject } from "@nestjs/swagger";

import { DomainErrorResponseDto } from "../http/dto/domain-error-response.dto";
import { ValidationErrorResponseDto } from "../http/dto/validation-error-response.dto";
import { applyArkDtoSchemas } from "./apply-ark-dto-schemas";

/**
 * Builds the OpenAPI 3.1 document of the API from the controllers of `app`. Bodies come from the exact JSON Schema
 * of their ArkType DTOs, so the typed client generated from this document matches the validation.
 */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
    const config = new DocumentBuilder()
        .setOpenAPIVersion("3.1.0")
        .setTitle("Buddy API")
        .setDescription("Self-hosted budget app.")
        .setVersion("0.0.0")
        .build();

    const document = SwaggerModule.createDocument(app, config, {
        extraModels: [DomainErrorResponseDto, ValidationErrorResponseDto]
    });

    return applyArkDtoSchemas(document);
}
