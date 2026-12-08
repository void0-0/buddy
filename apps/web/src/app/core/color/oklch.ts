/** A color in linear-light sRGB, each channel clamped to 0–1. */
export type LinearSrgb = readonly [red: number, green: number, blue: number];

/** A color in the OKLCH space: lightness 0–1, chroma ≥ 0, hue in degrees, alpha 0–1. */
export interface Oklch {
    readonly alpha: number;
    readonly c: number;
    readonly h: number;
    readonly l: number;
}

const OKLCH_PATTERN =
    /^oklch\(\s*(?<l>\d*\.?\d+)(?<lPercent>%?)\s+(?<c>\d*\.?\d+)\s+(?<h>-?\d*\.?\d+)(?:deg)?\s*(?:\/\s*(?<alpha>\d*\.?\d+)(?<alphaPercent>%?))?\s*\)$/u;

const PERCENT = 100;
const FULL_TURN = 360;
const HALF_TURN = 180;

/** WCAG 2 contrast ratio (1–21) between two colors, whichever is lighter. */
export function contrastRatio(first: Oklch, second: Oklch): number {
    const firstLuminance = relativeLuminance(first);
    const secondLuminance = relativeLuminance(second);
    const lighter = Math.max(firstLuminance, secondLuminance);
    const darker = Math.min(firstLuminance, secondLuminance);
    return (lighter + 0.05) / (darker + 0.05);
}

/** The shortest angle between two hues, in degrees (0–180). */
export function hueDistance(first: number, second: number): number {
    const difference = Math.abs(normalizeHue(first) - normalizeHue(second));
    return Math.min(difference, FULL_TURN - difference);
}

/** The `#rrggbb` sRGB hex code of an OKLCH color (gamut clipped, alpha ignored), for tools that cannot read OKLCH. */
export function oklchToHex(color: Oklch): string {
    return `#${oklchToLinearSrgb(color)
        .map((channel) =>
            Math.round(gammaEncode(channel) * 255)
                .toString(16)
                .padStart(2, "0")
        )
        .join("")}`;
}

/**
 * Converts an OKLCH color to linear-light sRGB (OKLab matrices by Björn Ottosson), clipping out-of-gamut channels to
 * 0–1. Alpha is ignored.
 */
export function oklchToLinearSrgb(color: Oklch): LinearSrgb {
    const hueRadians = (color.h * Math.PI) / HALF_TURN;
    const a = color.c * Math.cos(hueRadians);
    const b = color.c * Math.sin(hueRadians);

    const lPrime = color.l + 0.396_337_777_4 * a + 0.215_803_757_3 * b;
    const mPrime = color.l - 0.105_561_345_8 * a - 0.063_854_172_8 * b;
    const sPrime = color.l - 0.089_484_177_5 * a - 1.291_485_548 * b;

    const l = lPrime ** 3;
    const m = mPrime ** 3;
    const s = sPrime ** 3;

    return [
        clampChannel(4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s),
        clampChannel(-1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s),
        clampChannel(-0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s)
    ];
}

/** Parses a CSS `oklch(L C H [/ A])` color (L as a number or a percentage, H in degrees); `null` if it is not one. */
export function parseOklch(value: string): Oklch | null {
    const groups = OKLCH_PATTERN.exec(value.trim())?.groups;
    if (groups === undefined) {
        return null;
    }

    const lightness = Number(groups["l"]);
    const alpha = groups["alpha"] === undefined ? 1 : Number(groups["alpha"]);
    return {
        alpha: groups["alphaPercent"] === "%" ? alpha / PERCENT : alpha,
        c: Number(groups["c"]),
        h: normalizeHue(Number(groups["h"])),
        l: groups["lPercent"] === "%" ? lightness / PERCENT : lightness
    };
}

/** WCAG 2 relative luminance (0 for black, 1 for white) of an OKLCH color. */
export function relativeLuminance(color: Oklch): number {
    const [red, green, blue] = oklchToLinearSrgb(color);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function clampChannel(channel: number): number {
    return Math.min(1, Math.max(0, channel));
}

function gammaEncode(channel: number): number {
    return channel <= 0.003_130_8 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function normalizeHue(hue: number): number {
    return ((hue % FULL_TURN) + FULL_TURN) % FULL_TURN;
}
