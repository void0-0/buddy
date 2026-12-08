import { TestBed } from "@angular/core/testing";
import { TranslocoService } from "@jsverse/transloco";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { translocoTesting } from "../../../testing/transloco-testing";
import { LanguageService } from "./language.service";
import { LANGUAGE_STORAGE_KEY } from "./languages";

describe("the language service", () => {
    beforeEach(() => {
        localStorage.clear();
        TestBed.configureTestingModule({ imports: [translocoTesting()] });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts with the browser language when nothing is stored", async () => {
        expect.hasAssertions();

        vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA", "en"]);
        const service = TestBed.inject(LanguageService);
        await service.initialize();

        expect(service.language()).toBe("fr");
        expect(TestBed.inject(TranslocoService).getActiveLang()).toBe("fr");
        expect(document.documentElement.lang).toBe("fr-CA");
    });

    it("prefers the stored language", async () => {
        expect.hasAssertions();

        localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
        vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA"]);
        const service = TestBed.inject(LanguageService);
        await service.initialize();

        expect(service.language()).toBe("en");
    });

    it("switches the language and persists the choice", () => {
        expect.hasAssertions();

        const service = TestBed.inject(LanguageService);
        service.setLanguage("fr");

        expect(service.language()).toBe("fr");
        expect(service.locale()).toBe("fr-CA");
        expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("fr");
        expect(TestBed.inject(TranslocoService).translate("nav.settings")).toBe("Réglages");
    });
});
