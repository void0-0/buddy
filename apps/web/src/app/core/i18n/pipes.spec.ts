import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import { translocoTesting } from "../../../testing/transloco-testing";
import { BuddyAmountPipe } from "./buddy-amount.pipe";
import { BuddyDatePipe } from "./buddy-date.pipe";
import { LanguageService } from "./language.service";

/** Intl uses no-break spaces (U+00A0, U+202F) in French: compare with plain spaces. */
function withPlainSpaces(value: string): string {
    return value.replaceAll(/[  ]/gu, " ");
}

describe("buddyDate and buddyAmount pipes", () => {
    let language: LanguageService;

    beforeEach(() => {
        localStorage.clear();
        TestBed.configureTestingModule({ imports: [translocoTesting()], providers: [provideFakeApi(createFakeApi())] });
        language = TestBed.inject(LanguageService);
        language.setLanguage("en");
    });

    it("format a date in the active language and follow a language change", () => {
        expect.hasAssertions();

        const pipe = TestBed.runInInjectionContext(() => new BuddyDatePipe());

        expect(pipe.transform("2026-03-15")).toBe("Mar 15, 2026");
        expect(pipe.transform("2026-03-15", "d MMMM")).toBe("15 March");

        language.setLanguage("fr");

        expect(pipe.transform("2026-03-15")).toBe("15 mars 2026");
        expect(pipe.transform(null)).toBe("");
    });

    it("format cents in the instance currency and follow a language change", () => {
        expect.hasAssertions();

        const pipe = TestBed.runInInjectionContext(() => new BuddyAmountPipe());

        expect(pipe.transform(200_000)).toBe("$2,000.00");

        language.setLanguage("fr");

        expect(withPlainSpaces(pipe.transform(200_000))).toBe("2 000,00 $");
        expect(pipe.transform(undefined)).toBe("");
    });
});
