import { DECORATORS } from "@nestjs/swagger";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { toOpenApiJsonSchema } from "../openapi/ark-json-schema";
import { ARK_DTO_SCHEMA_EXTENSION, createArkDto, createArkResponseDto, isArkDtoClass } from "./create-ark-dto";

const createItemSchema = type({ "+": "delete", "note?": "string", quantity: "string.integer.parse", title: "string" });

class CreateItemDto extends createArkDto(createItemSchema) {}

describe("createArkDto", () => {
    it("exposes the schema on the DTO class and its subclasses", () => {
        expect.hasAssertions();
        expect(CreateItemDto.arkSchema).toBe(createItemSchema);
        expect(isArkDtoClass(CreateItemDto)).toBe(true);
    });

    it("carries the exact JSON Schema as an OpenAPI class extension, inherited by subclasses", () => {
        expect.hasAssertions();

        const extensions = Reflect.getMetadata(
            DECORATORS.API_EXTENSION,
            Object.getPrototypeOf(CreateItemDto) as object
        ) as Record<string, unknown>;

        expect(extensions[ARK_DTO_SCHEMA_EXTENSION]).toStrictEqual(toOpenApiJsonSchema(createItemSchema));
    });

    it("documents a morph by its input and drops the dialect marker", () => {
        expect.hasAssertions();
        expect(toOpenApiJsonSchema(createItemSchema)).toStrictEqual({
            properties: {
                note: { type: "string" },
                quantity: { pattern: "^(?:0|-?[1-9]\\d*)$", type: "string" },
                title: { type: "string" }
            },
            required: ["quantity", "title"],
            type: "object"
        });
    });

    it("declares each property, with its requiredness, for @nestjs/swagger", () => {
        expect.hasAssertions();

        const properties = Reflect.getMetadata(
            DECORATORS.API_MODEL_PROPERTIES_ARRAY,
            CreateItemDto.prototype
        ) as string[];
        const quantity = Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, CreateItemDto.prototype, "quantity") as {
            required: boolean;
            type: string;
        };
        const note = Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, CreateItemDto.prototype, "note") as {
            required: boolean;
        };

        expect(properties).toStrictEqual([":quantity", ":title", ":note"]);
        expect(quantity).toMatchObject({ required: true, type: "string" });
        expect(note).toMatchObject({ required: false });
    });

    it("gives a single type to every property", () => {
        expect.hasAssertions();

        class FlagsDto extends createArkDto(
            type({
                count: "1 | 2",
                enabled: "true",
                kind: "'a' | 'b'",
                note: "string | null",
                value: "string | number"
            })
        ) {}

        const typeOf = (key: string): unknown =>
            (Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, FlagsDto.prototype, key) as { type: unknown }).type;

        expect(["count", "enabled", "kind", "note", "value"].map(typeOf)).toStrictEqual([
            "number",
            "boolean",
            "string",
            "string",
            "number"
        ]);
    });

    it("accepts a response schema without morphs", () => {
        expect.hasAssertions();
        expect(createArkResponseDto(type({ name: "string" })).arkSchema).toBeDefined();
    });

    it("rejects a response schema with a morph, which the document would describe by its input", () => {
        expect.hasAssertions();
        expect(() => createArkResponseDto(createItemSchema)).toThrow(/must not contain morphs/u);
    });

    it("rejects a schema that is not an object", () => {
        expect.hasAssertions();
        expect(() => createArkDto(type("string[]"))).toThrow(TypeError);
    });

    it("does not recognize other classes as ArkType DTOs", () => {
        expect.hasAssertions();
        expect(isArkDtoClass(String)).toBe(false);
        expect(isArkDtoClass(Date)).toBe(false);
        expect(isArkDtoClass(undefined)).toBe(false);
    });
});
