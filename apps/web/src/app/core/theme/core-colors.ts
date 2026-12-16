import type { ColorScheme } from "./theme-definition";

/** The fixed status colors. A theme never defines them, and its main colors must stay away from their hues. */
export const STATUS_TOKENS = ["success", "warning", "destructive"] as const;

export type StatusToken = (typeof STATUS_TOKENS)[number];

/**
 * The feedback colors: the status colors plus `info`, the blue of messages that inform without alarming. `info` is not
 * a status: theme colors may sit near its hue (it signals nothing to confuse them with), so it is not guarded.
 */
export const FEEDBACK_TOKENS = [...STATUS_TOKENS, "info"] as const;

/** The core tokens: written after the theme palette, so no theme can override them. */
export const CORE_COLOR_TOKENS = [
    "success",
    "success-foreground",
    "warning",
    "warning-foreground",
    "destructive",
    "destructive-foreground",
    "info",
    "info-foreground",
    "scrim",
    "budou-fur",
    "budou-fur-shade",
    "budou-belly",
    "budou-ink",
    "budou-shine"
] as const;

export type CoreColorToken = (typeof CORE_COLOR_TOKENS)[number];

/**
 * Core color values per color scheme. Status colors (success ~150°, warning ~80°, destructive ~27°) and the info blue
 * (~250°) are product decisions and are not themable. Budou's colors are fixed too: the orange coat of a tuxedo cat,
 * kept at a moderate chroma (0.11) so it never reads as a warning, white tuxedo markings and dark eyes; his cheeks and
 * bow tie come from the theme (`tertiary`, `primary`).
 */
export const CORE_COLORS: Readonly<Record<ColorScheme, Readonly<Record<CoreColorToken, string>>>> = {
    dark: {
        "budou-belly": "oklch(0.98 0.01 85)",
        "budou-fur": "oklch(0.76 0.11 62)",
        "budou-fur-shade": "oklch(0.66 0.11 58)",
        "budou-ink": "oklch(0.25 0.03 52)",
        "budou-shine": "oklch(0.99 0 0)",
        destructive: "oklch(0.68 0.18 27)",
        "destructive-foreground": "oklch(0.17 0.02 27)",
        info: "oklch(0.72 0.13 250)",
        "info-foreground": "oklch(0.17 0.02 250)",
        scrim: "oklch(0 0 0 / 55%)",
        success: "oklch(0.72 0.14 150)",
        "success-foreground": "oklch(0.17 0.02 150)",
        warning: "oklch(0.80 0.14 80)",
        "warning-foreground": "oklch(0.20 0.04 80)"
    },
    light: {
        "budou-belly": "oklch(0.98 0.01 85)",
        "budou-fur": "oklch(0.76 0.11 62)",
        "budou-fur-shade": "oklch(0.66 0.11 58)",
        "budou-ink": "oklch(0.25 0.03 52)",
        "budou-shine": "oklch(0.99 0 0)",
        destructive: "oklch(0.56 0.20 27)",
        "destructive-foreground": "oklch(0.99 0.005 27)",
        info: "oklch(0.53 0.15 250)",
        "info-foreground": "oklch(1 0 0)",
        scrim: "oklch(0 0 0 / 30%)",
        success: "oklch(0.55 0.13 150)",
        "success-foreground": "oklch(1 0 0)",
        warning: "oklch(0.75 0.15 80)",
        "warning-foreground": "oklch(0.20 0.04 80)"
    }
};
