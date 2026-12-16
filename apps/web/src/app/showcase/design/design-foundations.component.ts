import { ChangeDetectionStrategy, Component } from "@angular/core";
import { TranslocoPipe } from "@jsverse/transloco";

import { CORE_COLOR_TOKENS, FEEDBACK_TOKENS } from "../../core/theme/core-colors";
import { THEME_PALETTE_TOKENS } from "../../core/theme/theme-definition";
import { DesignSectionComponent } from "./design-section.component";

/** A color swatch: a token, and the token of the text drawn on it when it has one (`primary-foreground`). */
export interface ColorSwatch {
    readonly foreground: string | null;
    readonly token: string;
}

/** A group of swatches, titled by a Transloco key. */
interface ColorGroup {
    readonly swatches: readonly ColorSwatch[];
    readonly titleKey: string;
}

/** A typography sample: the classes the app uses for it, and the Transloco key of what it is used for. */
interface TypographySample {
    readonly classes: string;
    readonly key: string;
}

const FOREGROUND_SUFFIX = "-foreground";

/**
 * The swatches of a list of tokens: each `-foreground` token is drawn on its base token (`primary-foreground` as the
 * "Aa" of `primary`) instead of standing on its own.
 */
export function colorSwatches(tokens: readonly string[]): ColorSwatch[] {
    const all = new Set(tokens);
    return tokens
        .filter((token) => !(token.endsWith(FOREGROUND_SUFFIX) && all.has(token.slice(0, -FOREGROUND_SUFFIX.length))))
        .map((token) => ({
            foreground: all.has(`${token}${FOREGROUND_SUFFIX}`) ? `${token}${FOREGROUND_SUFFIX}` : null,
            token
        }));
}

const STATUS_COLOR_TOKENS: readonly string[] = CORE_COLOR_TOKENS.filter((token) =>
    FEEDBACK_TOKENS.some((feedback) => token === feedback || token === `${feedback}${FOREGROUND_SUFFIX}`)
);

/** The colors (every token of the theme palette and every core token) and the text styles of the app. */
@Component({
    selector: "buddy-design-foundations",
    imports: [DesignSectionComponent, TranslocoPipe],
    templateUrl: "./design-foundations.component.html",
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: "contents" }
})
export class DesignFoundationsComponent {
    protected readonly colorGroups: readonly ColorGroup[] = [
        {
            swatches: colorSwatches(THEME_PALETTE_TOKENS.filter((token) => !token.startsWith("chart-"))),
            titleKey: "showcase.design.colors.theme"
        },
        {
            swatches: colorSwatches(THEME_PALETTE_TOKENS.filter((token) => token.startsWith("chart-"))),
            titleKey: "showcase.design.colors.charts"
        },
        { swatches: colorSwatches(STATUS_COLOR_TOKENS), titleKey: "showcase.design.colors.status" },
        {
            swatches: colorSwatches(CORE_COLOR_TOKENS.filter((token) => token === "scrim")),
            titleKey: "showcase.design.colors.overlay"
        },
        {
            swatches: colorSwatches(CORE_COLOR_TOKENS.filter((token) => token.startsWith("budou-"))),
            titleKey: "showcase.design.colors.budou"
        }
    ];

    protected readonly typography: readonly TypographySample[] = [
        { classes: "text-3xl font-semibold tracking-tight", key: "showcase.design.typography.setupTitle" },
        { classes: "text-2xl font-semibold tracking-tight", key: "showcase.design.typography.pageTitle" },
        { classes: "text-xl font-semibold tracking-tight", key: "showcase.design.typography.emptyTitle" },
        { classes: "text-lg font-semibold", key: "showcase.design.typography.sectionTitle" },
        { classes: "text-lg font-semibold tabular-nums", key: "showcase.design.typography.total" },
        { classes: "text-sm font-semibold", key: "showcase.design.typography.groupTitle" },
        { classes: "text-base", key: "showcase.design.typography.body" },
        { classes: "font-medium", key: "showcase.design.typography.emphasis" },
        { classes: "text-muted-foreground", key: "showcase.design.typography.subtitle" },
        { classes: "text-sm", key: "showcase.design.typography.small" },
        { classes: "text-sm text-muted-foreground", key: "showcase.design.typography.secondary" },
        { classes: "text-xs text-muted-foreground", key: "showcase.design.typography.hint" },
        { classes: "text-sm text-destructive", key: "showcase.design.typography.error" }
    ];

    /** The CSS value of a token, a variable ThemeService writes on `<html>`. */
    protected cssVariable(token: string | null): string | null {
        return token === null ? null : `var(--${token})`;
    }
}
