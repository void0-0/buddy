import { describe, expect, it } from "vitest";

import { formatAmount } from "./format-amount";

/** Intl uses no-break spaces (U+00A0, U+202F) in French: compare with plain spaces. */
function withPlainSpaces(value: string): string {
    return value.replaceAll(/[  ]/gu, " ");
}

describe("formatAmount", () => {
    it("formats cents as Canadian dollars in English and in French", () => {
        expect.hasAssertions();
        expect(formatAmount(123_456, "en", "CAD")).toBe("$1,234.56");
        expect(withPlainSpaces(formatAmount(123_456, "fr", "CAD"))).toBe("1 234,56 $");
        expect(formatAmount(0, "en", "CAD")).toBe("$0.00");
        expect(formatAmount(-500, "en", "CAD")).toBe("-$5.00");
    });

    it("uses the configured currency", () => {
        expect.hasAssertions();
        expect(formatAmount(1050, "en", "EUR")).toBe("€10.50");
        expect(withPlainSpaces(formatAmount(1050, "fr", "EUR"))).toBe("10,50 €");
    });

    it("returns an empty string for a missing amount", () => {
        expect.hasAssertions();
        expect(formatAmount(null, "en", "CAD")).toBe("");
        expect(formatAmount(undefined, "fr", "CAD")).toBe("");
    });
});
