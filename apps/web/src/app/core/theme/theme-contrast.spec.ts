import { describe, expect, it } from "vitest";

import {
    AA_LARGE_TEXT_CONTRAST,
    AA_TEXT_CONTRAST,
    focusRingChecks,
    statusContrastChecks,
    statusOnSurfaceChecks,
    themeContrastChecks
} from "./theme-contrast";
import { BUILT_IN_THEMES } from "./themes/built-in-themes";

describe("theme contrast", () => {
    it.each(BUILT_IN_THEMES.map((theme) => [theme.id, theme] as const))(
        "gives every text pair of %s at least WCAG AA (4.5:1)",
        (_id, theme) => {
            expect.hasAssertions();

            const failing = themeContrastChecks(theme).filter((check) => check.ratio < AA_TEXT_CONTRAST);

            expect(failing).toStrictEqual([]);
        }
    );

    it("gives every status text pair at least WCAG AA (4.5:1)", () => {
        expect.hasAssertions();

        // Light success (oklch(0.55 0.13 150), a fixed product value) only passes with pure white text (about 4.57:1).
        const failing = statusContrastChecks().filter((check) => check.ratio < AA_TEXT_CONTRAST);

        expect(failing).toStrictEqual([]);
    });

    it.each(BUILT_IN_THEMES.map((theme) => [theme.id, theme] as const))(
        "keeps destructive text readable on the surfaces of %s",
        (_id, theme) => {
            expect.hasAssertions();
            expect(statusOnSurfaceChecks(theme).filter((check) => check.ratio < AA_TEXT_CONTRAST)).toStrictEqual([]);
        }
    );

    it.each(BUILT_IN_THEMES.map((theme) => [theme.id, theme] as const))(
        "gives the focus ring of %s at least 3:1 on the surfaces",
        (_id, theme) => {
            expect.hasAssertions();
            expect(focusRingChecks(theme).filter((check) => check.ratio < AA_LARGE_TEXT_CONTRAST)).toStrictEqual([]);
        }
    );
});
