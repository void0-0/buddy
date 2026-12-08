import { describe, expect, it } from "vitest";

import { hueDistance, parseOklch } from "../color/oklch";
import { CORE_COLORS, STATUS_TOKENS } from "./core-colors";
import { COLOR_SCHEMES } from "./theme-definition";
import type { ThemeDefinition } from "./theme-definition";
import { AURORA_THEME } from "./themes/aurora.theme";
import { BUILT_IN_THEMES } from "./themes/built-in-themes";
import { GUARDED_THEME_TOKENS, validateThemeColors } from "./validate-theme-colors";

/** Aurora with an amber primary (hue 85°, 5° from warning) in light, and a near-neutral reddish ring in dark. */
const AMBER_THEME: ThemeDefinition = {
    ...AURORA_THEME,
    dark: { ...AURORA_THEME.dark, ring: "oklch(0.7 0.03 27)", secondary: "oklch(0.7 0.12 140)" },
    id: "amber",
    light: { ...AURORA_THEME.light, primary: "oklch(0.7 0.15 85)" },
    name: "Amber"
};

/** The OKLCH hue of a CSS color, `NaN` when it cannot be read (which fails any distance check). */
function hueOf(color: string): number {
    return parseOklch(color)?.h ?? Number.NaN;
}

describe("validateThemeColors", () => {
    it.each(BUILT_IN_THEMES.map((theme) => [theme.id, theme] as const))(
        "accepts the built-in theme %s",
        (_id, theme) => {
            expect.hasAssertions();
            expect(validateThemeColors(theme)).toStrictEqual([]);
        }
    );

    it("refuses a theme color whose hue is too close to a status color, in either scheme", () => {
        expect.hasAssertions();
        expect(validateThemeColors(AMBER_THEME)).toStrictEqual([
            { hueDistance: 5, kind: "tooCloseToStatus", scheme: "light", status: "warning", token: "primary" },
            { hueDistance: 10, kind: "tooCloseToStatus", scheme: "dark", status: "success", token: "secondary" }
        ]);
    });

    it("ignores the hue of a near-neutral color", () => {
        expect.hasAssertions();

        const issues = validateThemeColors(AMBER_THEME);

        expect(issues.some((issue) => issue.token === "ring")).toBe(false);
    });

    it("reports a color it cannot read", () => {
        expect.hasAssertions();
        expect(
            validateThemeColors({ ...AURORA_THEME, light: { ...AURORA_THEME.light, accent: "#ff0000" } })
        ).toStrictEqual([{ kind: "unparseable", scheme: "light", token: "accent" }]);
    });

    it("keeps every Aurora main hue at least 60° away from the status hues", () => {
        expect.hasAssertions();

        const distances = COLOR_SCHEMES.flatMap((scheme) =>
            GUARDED_THEME_TOKENS.flatMap((token) =>
                STATUS_TOKENS.map((status) =>
                    hueDistance(hueOf(AURORA_THEME[scheme][token]), hueOf(CORE_COLORS[scheme][status]))
                )
            )
        );

        expect(Math.min(...distances)).toBeGreaterThanOrEqual(60);
    });
});
