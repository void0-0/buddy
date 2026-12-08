import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { parseJsonColumn } from "./parse-json-column";
import { UnableToTransformToDomainException } from "./unable-to-transform-to-domain.exception";

const scheduleSchema = type({ "+": "delete", day: "1 <= number.integer <= 31" });

describe("parseJsonColumn", () => {
    it("returns the parsed value", () => {
        expect.hasAssertions();
        expect(parseJsonColumn(scheduleSchema, { day: 15, stale: true }, "schedule")).toStrictEqual({ day: 15 });
    });

    it("throws UnableToTransformToDomainException naming the column", () => {
        expect.hasAssertions();
        expect(() => parseJsonColumn(scheduleSchema, { day: 40 }, "schedule")).toThrow(
            UnableToTransformToDomainException
        );
        expect(() => parseJsonColumn(scheduleSchema, null, "schedule")).toThrow(/schedule/u);
    });
});
