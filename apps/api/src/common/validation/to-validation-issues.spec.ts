import { type } from "arktype";
import { describe, expect, it } from "vitest";

import { toValidationIssues } from "./to-validation-issues";

describe("toValidationIssues", () => {
    it("keeps the path, code and message of every error", () => {
        expect.hasAssertions();

        const result = type({ lines: type({ amountCents: "number.integer" }).array(), name: "string > 0" })({
            lines: [{ amountCents: 1.5 }],
            name: ""
        });

        expect(result).toBeInstanceOf(type.errors);
        expect(toValidationIssues(result as type.errors)).toStrictEqual(
            expect.arrayContaining([
                { code: "divisor", message: expect.any(String) as string, path: ["lines", 0, "amountCents"] },
                { code: "minLength", message: expect.any(String) as string, path: ["name"] }
            ])
        );
    });
});
