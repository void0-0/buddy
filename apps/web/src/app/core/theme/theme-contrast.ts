import { contrastRatio, parseOklch } from "../color/oklch";
import { CORE_COLORS } from "./core-colors";
import type { CoreColorToken } from "./core-colors";
import { COLOR_SCHEMES } from "./theme-definition";
import type { ColorScheme, ThemeDefinition, ThemePaletteToken } from "./theme-definition";

/** WCAG 2 AA minimum contrast for normal text. */
export const AA_TEXT_CONTRAST = 4.5;

/** WCAG 2 AA minimum contrast for large text and user-interface components. */
export const AA_LARGE_TEXT_CONTRAST = 3;

/** The [text, background] pairs of a palette that carry text. */
export const THEME_TEXT_PAIRS = [
    ["foreground", "background"],
    ["card-foreground", "card"],
    ["popover-foreground", "popover"],
    ["primary-foreground", "primary"],
    ["secondary-foreground", "secondary"],
    ["tertiary-foreground", "tertiary"],
    ["muted-foreground", "muted"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["accent-foreground", "accent"]
] as const satisfies readonly (readonly [ThemePaletteToken, ThemePaletteToken])[];

/** The [text, background] pairs of the core status colors. */
export const STATUS_TEXT_PAIRS = [
    ["success-foreground", "success"],
    ["warning-foreground", "warning"],
    ["destructive-foreground", "destructive"],
    ["info-foreground", "info"]
] as const satisfies readonly (readonly [CoreColorToken, CoreColorToken])[];

/** The contrast of one [text, background] pair in one scheme. */
export interface ContrastCheck {
    readonly background: string;
    readonly ratio: number;
    readonly scheme: ColorScheme;
    readonly text: string;
}

/** The focus ring against the page surfaces: a user-interface indicator, which needs 3:1. */
export function focusRingChecks(theme: ThemeDefinition): ContrastCheck[] {
    return COLOR_SCHEMES.flatMap((scheme) =>
        (["background", "card", "popover"] as const).map((background) => ({
            background,
            ratio: ratioOf(theme[scheme].ring, theme[scheme][background]),
            scheme,
            text: "ring"
        }))
    );
}

/** The contrast of every status text pair, in both schemes. */
export function statusContrastChecks(): ContrastCheck[] {
    return COLOR_SCHEMES.flatMap((scheme) =>
        STATUS_TEXT_PAIRS.map(([text, background]) => ({
            background,
            ratio: ratioOf(CORE_COLORS[scheme][text], CORE_COLORS[scheme][background]),
            scheme,
            text
        }))
    );
}

/**
 * Status colors used directly on the page surfaces. Only `destructive` is ever text (inline errors, `text-destructive`)
 * and needs 4.5:1 on `background` and `card`; `success` and `warning` are surfaces only, always paired with their
 * `-foreground` (checked by {@link statusContrastChecks}), never text on the page.
 */
export function statusOnSurfaceChecks(theme: ThemeDefinition): ContrastCheck[] {
    return COLOR_SCHEMES.flatMap((scheme) =>
        (["background", "card"] as const).map((background) => ({
            background,
            ratio: ratioOf(CORE_COLORS[scheme].destructive, theme[scheme][background]),
            scheme,
            text: "destructive"
        }))
    );
}

/** The contrast of every text pair of a theme, in both schemes. An unparseable color counts as a ratio of 1. */
export function themeContrastChecks(theme: ThemeDefinition): ContrastCheck[] {
    return COLOR_SCHEMES.flatMap((scheme) =>
        THEME_TEXT_PAIRS.map(([text, background]) => ({
            background,
            ratio: ratioOf(theme[scheme][text], theme[scheme][background]),
            scheme,
            text
        }))
    );
}

function ratioOf(text: string, background: string): number {
    const textColor = parseOklch(text);
    const backgroundColor = parseOklch(background);
    if (textColor === null || backgroundColor === null) {
        return 1;
    }
    return contrastRatio(textColor, backgroundColor);
}
