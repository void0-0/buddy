import { entityIdSchema } from "@buddy/contracts";
import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { UuidV7IdGenerator } from "./uuid-v7-id-generator";

describe("UuidV7IdGenerator", () => {
    it("generates UUID v7 entity ids", () => {
        expect.hasAssertions();

        const id = new UuidV7IdGenerator().generate();

        expect(entityIdSchema(id)).not.toBeInstanceOf(type.errors);
    });

    it("generates distinct, time-ordered ids", () => {
        expect.hasAssertions();

        const generator = new UuidV7IdGenerator();
        const ids = Array.from({ length: 50 }, () => generator.generate());

        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toStrictEqual(ids.toSorted((left, right) => left.localeCompare(right)));
    });
});
