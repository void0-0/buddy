import { hueDistance, parseOklch } from "../color/oklch";
import { CORE_COLORS, STATUS_TOKENS } from "./core-colors";
import type { StatusToken } from "./core-colors";
import { COLOR_SCHEMES } from "./theme-definition";
import type { ColorScheme, ThemeDefinition, ThemePaletteToken } from "./theme-definition";

/** Minimum OKLCH hue distance, in degrees, between a guarded theme color and every status color. */
export const STATUS_HUE_MIN_DISTANCE = 45;

/** Below this OKLCH chroma a color is near-neutral, so its hue cannot be confused with a status color. */
export const NEUTRAL_CHROMA_LIMIT = 0.04;

/** The theme tokens that must stay away from the status hues. */
export const GUARDED_THEME_TOKENS = [
    "primary",
    "secondary",
    "tertiary",
    "accent",
    "ring"
] as const satisfies readonly ThemePaletteToken[];

/** Why a theme color is refused. */
export type ThemeColorIssue =
    | {
          readonly hueDistance: number;
          readonly kind: "tooCloseToStatus";
          readonly scheme: ColorScheme;
          readonly status: StatusToken;
          readonly token: ThemePaletteToken;
      }
    | { readonly kind: "unparseable"; readonly scheme: ColorScheme; readonly token: ThemePaletteToken };

/**
 * Checks that a theme's main colors (`primary`, `secondary`, `tertiary`, `accent`, `ring`), in its light and dark
 * palettes, stay at least {@link STATUS_HUE_MIN_DISTANCE}° of OKLCH hue away from every status color of the same
 * scheme, unless their chroma is below {@link NEUTRAL_CHROMA_LIMIT}. Returns every issue; the theme is valid when the
 * list is empty. The theme-customization module reuses it to restrict the colors a user can pick.
 */
export function validateThemeColors(theme: ThemeDefinition): ThemeColorIssue[] {
    const issues: ThemeColorIssue[] = [];
    for (const scheme of COLOR_SCHEMES) {
        for (const token of GUARDED_THEME_TOKENS) {
            const color = parseOklch(theme[scheme][token]);
            if (color === null) {
                issues.push({ kind: "unparseable", scheme, token });
                continue;
            }
            if (color.c < NEUTRAL_CHROMA_LIMIT) {
                continue;
            }

            for (const status of STATUS_TOKENS) {
                const statusColor = parseOklch(CORE_COLORS[scheme][status]);
                if (statusColor === null) {
                    continue;
                }
                const distance = hueDistance(color.h, statusColor.h);
                if (distance < STATUS_HUE_MIN_DISTANCE) {
                    issues.push({ hueDistance: distance, kind: "tooCloseToStatus", scheme, status, token });
                }
            }
        }
    }
    return issues;
}
