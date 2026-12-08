import { describe, expect, it } from "vitest";

import { resolveInitialLanguage } from "./languages";

describe("resolveInitialLanguage", () => {
    it("prefers the stored language", () => {
        expect.hasAssertions();
        expect(resolveInitialLanguage("fr", ["en-US"])).toBe("fr");
    });

    it("falls back to the first supported browser language, by primary subtag", () => {
        expect.hasAssertions();
        expect(resolveInitialLanguage(null, ["de-DE", "fr-CA", "en"])).toBe("fr");
        expect(resolveInitialLanguage("klingon", ["EN-gb"])).toBe("en");
    });

    it("defaults to English", () => {
        expect.hasAssertions();
        expect(resolveInitialLanguage(null, ["de", "es"])).toBe("en");
        expect(resolveInitialLanguage(null, [])).toBe("en");
    });
});
