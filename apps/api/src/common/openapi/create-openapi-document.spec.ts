import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { ApiCreatedResponse } from "@nestjs/swagger";
import type { OpenAPIObject } from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { DomainErrorKind } from "../domain/exceptions/domain.exception";
import { ApiErrorResponses } from "../http/api-error-responses.decorator";
import { createArkDto } from "../http/create-ark-dto";
import { toOpenApiJsonSchema } from "./ark-json-schema";
import { createOpenApiDocument } from "./create-openapi-document";

const itemSchema = type({
    "+": "delete",
    "kind?": "'fixed' | 'variable'",
    name: "string > 0",
    tags: type("string").array()
});
const itemParamsSchema = type({ "+": "delete", id: "string.uuid.v7" });
const itemQuerySchema = type({ "+": "delete", "search?": "string", status: "'active' | 'archived'" });

class ItemDto extends createArkDto(itemSchema) {}
class ItemParamsDto extends createArkDto(itemParamsSchema) {}
class ItemQueryDto extends createArkDto(itemQuerySchema) {}

@Controller("items")
class ItemsController {
    @Post()
    @ApiCreatedResponse({ type: ItemDto })
    @ApiErrorResponses(DomainErrorKind.Conflict, DomainErrorKind.RuleViolation)
    public create(@Body() body: ItemDto): ItemDto {
        return body;
    }

    @Get(":id")
    @ApiErrorResponses(DomainErrorKind.NotFound)
    public find(@Param() params: ItemParamsDto, @Query() query: ItemQueryDto): string {
        return `${params.id}${query.status}`;
    }
}

/** Builds the document of a test application exposing {@link ItemsController}. */
async function createDocument(): Promise<OpenAPIObject> {
    const moduleRef = await Test.createTestingModule({ controllers: [ItemsController] }).compile();
    const app: INestApplication = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    const document = createOpenApiDocument(app);
    await app.close();

    return document;
}

describe("createOpenApiDocument", () => {
    it("produces an OpenAPI 3.1 document", async () => {
        expect.hasAssertions();

        const document = await createDocument();

        expect(document.openapi).toBe("3.1.0");
        expect(Object.keys(document.paths)).toStrictEqual(["/api/items", "/api/items/{id}"]);
    });

    it("describes an ArkType DTO with the exact JSON Schema of its schema", async () => {
        expect.hasAssertions();

        const document = await createDocument();

        expect(document.components?.schemas?.ItemDto).toStrictEqual(toOpenApiJsonSchema(itemSchema));
        expect(document.paths["/api/items"]?.post?.requestBody).toStrictEqual({
            content: { "application/json": { schema: { $ref: "#/components/schemas/ItemDto" } } },
            required: true
        });
    });

    it("documents the error bodies", async () => {
        expect.hasAssertions();

        const document = await createDocument();

        expect(document.components?.schemas).toHaveProperty("DomainErrorResponseDto.properties.code.enum");
        expect(document.components?.schemas).toHaveProperty("ValidationErrorResponseDto.properties.issues");
    });

    it("documents the error responses declared by ApiErrorResponses", async () => {
        expect.hasAssertions();

        const document = await createDocument();
        const bodyOf = (path: string, method: "get" | "post", status: string): unknown => {
            const response = document.paths[path]?.[method]?.responses[status] as
                | { content?: Record<string, { schema: unknown }> }
                | undefined;
            return response?.content?.["application/json"]?.schema;
        };

        expect([
            bodyOf("/api/items/{id}", "get", "404"),
            bodyOf("/api/items/{id}", "get", "422"),
            bodyOf("/api/items", "post", "409"),
            bodyOf("/api/items", "post", "422")
        ]).toStrictEqual([
            { $ref: "#/components/schemas/DomainErrorResponseDto" },
            { $ref: "#/components/schemas/ValidationErrorResponseDto" },
            { $ref: "#/components/schemas/DomainErrorResponseDto" },
            {
                oneOf: [
                    { $ref: "#/components/schemas/ValidationErrorResponseDto" },
                    { $ref: "#/components/schemas/DomainErrorResponseDto" }
                ]
            }
        ]);
    });

    it("lists the fields of @Param and @Query DTOs as parameters", async () => {
        expect.hasAssertions();

        const document = await createDocument();

        expect(document.paths["/api/items/{id}"]?.get?.parameters).toStrictEqual(
            expect.arrayContaining([
                expect.objectContaining({ in: "path", name: "id", required: true }),
                expect.objectContaining({ in: "query", name: "search", required: false }),
                expect.objectContaining({ in: "query", name: "status", required: true })
            ])
        );
    });

    it("leaves no ArkType extension in the document", async () => {
        expect.hasAssertions();

        const document = await createDocument();

        expect(JSON.stringify(document)).not.toContain("x-ark-dto-schema");
    });
});
