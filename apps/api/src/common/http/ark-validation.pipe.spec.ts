import { UnprocessableEntityException } from "@nestjs/common";
import type { ArgumentMetadata } from "@nestjs/common";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { ArkValidationPipe } from "./ark-validation.pipe";
import { createArkDto } from "./create-ark-dto";

class CreateItemDto extends createArkDto(
    type({ "+": "delete", quantity: "number.integer > 0", tags: type("string > 0").array() })
) {}

class ListItemsQueryDto extends createArkDto(type({ "+": "delete", "limit?": "string.integer.parse" })) {}

const pipe = new ArkValidationPipe();

function bodyOf(metatype: ArgumentMetadata["metatype"]): ArgumentMetadata {
    return { metatype, type: "body" };
}

function catchUnprocessable(run: () => unknown): UnprocessableEntityException {
    try {
        run();
    } catch (error) {
        if (error instanceof UnprocessableEntityException) {
            return error;
        }
        throw error;
    }
    throw new Error("expected a 422");
}

describe("ArkValidationPipe", () => {
    it("returns the validated value", () => {
        expect.hasAssertions();
        expect(pipe.transform({ quantity: 2, tags: ["a"] }, bodyOf(CreateItemDto))).toStrictEqual({
            quantity: 2,
            tags: ["a"]
        });
    });

    it("removes undeclared keys", () => {
        expect.hasAssertions();
        expect(pipe.transform({ id: "forged", quantity: 2, tags: [] }, bodyOf(CreateItemDto))).toStrictEqual({
            quantity: 2,
            tags: []
        });
    });

    it("returns the morphed value of a query", () => {
        expect.hasAssertions();
        expect(pipe.transform({ limit: "20" }, { metatype: ListItemsQueryDto, type: "query" })).toStrictEqual({
            limit: 20
        });
    });

    it("answers 422 with every issue", () => {
        expect.hasAssertions();

        const error = catchUnprocessable(() => pipe.transform({ quantity: 0, tags: [""] }, bodyOf(CreateItemDto)));

        expect(error.getStatus()).toBe(422);
        expect(error.getResponse()).toStrictEqual({
            code: "VALIDATION_FAILED",
            issues: [
                { code: "min", message: expect.any(String) as string, path: ["quantity"] },
                { code: "minLength", message: expect.any(String) as string, path: ["tags", 0] }
            ],
            message: expect.stringMatching(/^Invalid request body: /u) as string
        });
    });

    it("names the source of the invalid value", () => {
        expect.hasAssertions();

        const error = catchUnprocessable(() =>
            pipe.transform({ limit: "many" }, { metatype: ListItemsQueryDto, type: "query" })
        );

        expect(error.getResponse()).toMatchObject({ message: expect.stringMatching(/^Invalid query: /u) as string });
    });

    it("reports a missing body as a root issue", () => {
        expect.hasAssertions();

        const error = catchUnprocessable(() => pipe.transform(undefined, bodyOf(CreateItemDto)));

        expect(error.getResponse()).toMatchObject({ issues: [{ path: [] }] });
    });

    it("leaves named fields and custom decorators untouched", () => {
        expect.hasAssertions();

        const value = { anything: true };

        expect(pipe.transform("raw", { data: "id", metatype: String, type: "param" })).toBe("raw");
        expect(pipe.transform(value, { metatype: Object, type: "custom" })).toBe(value);
    });

    it.each([
        ["Object", Object],
        ["no class", undefined],
        ["Date", Date]
    ])("fails loudly when a whole body is typed with %s", (name, metatype) => {
        expect.hasAssertions();
        expect(() => pipe.transform({}, bodyOf(metatype))).toThrow(
            new RegExp(`@Body\\(\\) is typed with ${name}, not a DTO created by createArkDto`, "u")
        );
    });

    it("fails loudly when a whole query or params object is not an ArkType DTO", () => {
        expect.hasAssertions();
        expect(() => pipe.transform({}, { metatype: Object, type: "query" })).toThrow(/@Query\(\)/u);
        expect(() => pipe.transform({}, { metatype: Object, type: "param" })).toThrow(/@Param\(\)/u);
    });

    it("does not validate a single field typed with a DTO", () => {
        expect.hasAssertions();
        expect(pipe.transform("2", { data: "quantity", metatype: CreateItemDto, type: "query" })).toBe("2");
    });
});
