/**
 * The color tokens of a theme palette, in the spartan/shadcn naming plus `tertiary`. Each value is a CSS
 * `oklch(L C H)` color. Status colors (`success`, `warning`, `destructive`) are not part of a palette: they are fixed
 * core tokens (see `core-colors.ts`) that a theme can neither redefine nor imitate.
 */
export const THEME_PALETTE_TOKENS = [
    "background",
    "foreground",
    "card",
    "card-foreground",
    "popover",
    "popover-foreground",
    "primary",
    "primary-foreground",
    "secondary",
    "secondary-foreground",
    "tertiary",
    "tertiary-foreground",
    "muted",
    "muted-foreground",
    "accent",
    "accent-foreground",
    "border",
    "input",
    "ring",
    "chart-1",
    "chart-2",
    "chart-3",
    "chart-4",
    "chart-5"
] as const;

/** One palette of a theme (light or dark): an `oklch(...)` CSS color per token. */
export type ThemePalette = Readonly<Record<ThemePaletteToken, string>>;

export type ThemePaletteToken = (typeof THEME_PALETTE_TOKENS)[number];

/** The two color schemes every theme defines. */
export const COLOR_SCHEMES = ["light", "dark"] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

/** A theme: a light and a dark palette. `name` is a proper name, shown as is in every language. */
export interface ThemeDefinition {
    readonly dark: ThemePalette;
    readonly id: string;
    readonly light: ThemePalette;
    readonly name: string;
}
