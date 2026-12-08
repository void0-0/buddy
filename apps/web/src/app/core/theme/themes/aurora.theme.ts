import type { ThemeDefinition } from "../theme-definition";

/**
 * Aurora, the default theme: indigo primary (275°), cyan secondary (215°), orchid tertiary (325°), on indigo-tinted
 * neutrals. Every main hue stays at least 60° from the closest status hue, and every token / `-foreground` pair passes
 * WCAG AA (checked by `theme-contrast.spec.ts`). Secondary and tertiary carry dark text in both schemes: white text
 * would not reach 4.5:1 on their light-scheme values.
 */
export const AURORA_THEME: ThemeDefinition = {
    dark: {
        accent: "oklch(0.28 0.04 275)",
        "accent-foreground": "oklch(0.93 0.02 275)",
        background: "oklch(0.17 0.02 275)",
        border: "oklch(0.30 0.025 275)",
        card: "oklch(0.21 0.022 275)",
        "card-foreground": "oklch(0.95 0.01 275)",
        "chart-1": "oklch(0.72 0.14 275)",
        "chart-2": "oklch(0.76 0.10 215)",
        "chart-3": "oklch(0.74 0.13 325)",
        "chart-4": "oklch(0.80 0.08 245)",
        "chart-5": "oklch(0.60 0.12 300)",
        foreground: "oklch(0.95 0.01 275)",
        input: "oklch(0.33 0.028 275)",
        muted: "oklch(0.25 0.025 275)",
        "muted-foreground": "oklch(0.72 0.03 275)",
        popover: "oklch(0.23 0.024 275)",
        "popover-foreground": "oklch(0.95 0.01 275)",
        primary: "oklch(0.72 0.14 275)",
        "primary-foreground": "oklch(0.17 0.02 275)",
        ring: "oklch(0.72 0.14 275)",
        secondary: "oklch(0.76 0.10 215)",
        "secondary-foreground": "oklch(0.17 0.02 215)",
        tertiary: "oklch(0.74 0.13 325)",
        "tertiary-foreground": "oklch(0.17 0.02 325)"
    },
    id: "aurora",
    light: {
        accent: "oklch(0.945 0.025 275)",
        "accent-foreground": "oklch(0.30 0.08 275)",
        background: "oklch(0.985 0.006 275)",
        border: "oklch(0.90 0.015 275)",
        card: "oklch(1 0 0)",
        "card-foreground": "oklch(0.22 0.03 275)",
        "chart-1": "oklch(0.55 0.17 275)",
        "chart-2": "oklch(0.65 0.11 215)",
        "chart-3": "oklch(0.62 0.16 325)",
        "chart-4": "oklch(0.72 0.10 245)",
        "chart-5": "oklch(0.45 0.12 300)",
        foreground: "oklch(0.22 0.03 275)",
        input: "oklch(0.88 0.018 275)",
        muted: "oklch(0.955 0.012 275)",
        "muted-foreground": "oklch(0.48 0.03 275)",
        popover: "oklch(1 0 0)",
        "popover-foreground": "oklch(0.22 0.03 275)",
        primary: "oklch(0.50 0.17 275)",
        "primary-foreground": "oklch(0.99 0.005 275)",
        ring: "oklch(0.55 0.15 275)",
        secondary: "oklch(0.62 0.11 215)",
        "secondary-foreground": "oklch(0.16 0.03 215)",
        tertiary: "oklch(0.60 0.16 325)",
        "tertiary-foreground": "oklch(0.15 0.03 325)"
    },
    name: "Aurora"
};
