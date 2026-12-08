import { computed, DestroyRef, DOCUMENT, effect, inject, Service, signal } from "@angular/core";

import { BrowserStorage } from "../storage/browser-storage.service";
import { CORE_COLOR_TOKENS, CORE_COLORS } from "./core-colors";
import { THEME_PALETTE_TOKENS } from "./theme-definition";
import type { ColorScheme, ThemeDefinition } from "./theme-definition";
import { THEMES } from "./themes.token";
import { AURORA_THEME } from "./themes/aurora.theme";
import { validateThemeColors } from "./validate-theme-colors";

/** How the color scheme is chosen: follow the operating system, or force light or dark. */
export const THEME_MODES = ["system", "light", "dark"] as const;

export type ThemeMode = (typeof THEME_MODES)[number];

/** `localStorage` key of the chosen {@link ThemeMode}. */
export const THEME_MODE_STORAGE_KEY = "buddy.theme.mode";

/** `localStorage` key of the active theme id. */
export const THEME_ID_STORAGE_KEY = "buddy.theme.id";

const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

/**
 * Applies the active theme: writes its palette for the resolved color scheme as CSS variables on the document root
 * (`--primary`, `--tertiary`...), then the fixed core colors (status, Budou) so a theme can never override them, and
 * toggles the `dark` class. In `system` mode it follows `prefers-color-scheme` live. Themes failing
 * {@link validateThemeColors} are never applied.
 */
@Service()
export class ThemeService {
    private readonly document = inject(DOCUMENT);
    private readonly storage = inject(BrowserStorage);
    private readonly destroyRef = inject(DestroyRef);
    private readonly registeredThemes = inject(THEMES, { optional: true }) ?? [AURORA_THEME];

    /** The registered themes that pass {@link validateThemeColors}. */
    public readonly availableThemes: readonly ThemeDefinition[] = this.registeredThemes.filter(
        (theme) => validateThemeColors(theme).length === 0
    );

    private readonly darkSchemeQuery = this.matchDarkScheme();
    private readonly systemPrefersDark = signal(this.darkSchemeQuery?.matches ?? false);
    private readonly modeState = signal<ThemeMode>("system");
    private readonly themeIdState = signal<string>(AURORA_THEME.id);

    /** The chosen mode, persisted. */
    public readonly mode = this.modeState.asReadonly();

    /** The id of the chosen theme, persisted (it may name a theme that no longer exists: {@link activeTheme} falls back). */
    public readonly activeThemeId = this.themeIdState.asReadonly();

    /** The theme in use: the chosen one if it is available, else the default. */
    public readonly activeTheme = computed(
        () =>
            this.availableThemes.find((theme) => theme.id === this.themeIdState()) ??
            this.availableThemes.find((theme) => theme.id === AURORA_THEME.id) ??
            AURORA_THEME
    );

    /** The color scheme in use once `system` is resolved. */
    public readonly colorScheme = computed<ColorScheme>(() => {
        const mode = this.modeState();
        if (mode === "system") {
            return this.systemPrefersDark() ? "dark" : "light";
        }
        return mode;
    });

    constructor() {
        this.modeState.set(this.readMode());
        this.themeIdState.set(this.storage.read(THEME_ID_STORAGE_KEY) ?? AURORA_THEME.id);

        this.followSystemScheme();
        effect(() => {
            this.apply(this.activeTheme(), this.colorScheme());
        });
    }

    public setMode(mode: ThemeMode): void {
        this.modeState.set(mode);
        this.storage.write(THEME_MODE_STORAGE_KEY, mode);
    }

    public setTheme(themeId: string): void {
        this.themeIdState.set(themeId);
        this.storage.write(THEME_ID_STORAGE_KEY, themeId);
    }

    private apply(theme: ThemeDefinition, scheme: ColorScheme): void {
        const root = this.document.documentElement;
        const palette = theme[scheme];
        for (const token of THEME_PALETTE_TOKENS) {
            root.style.setProperty(`--${token}`, palette[token]);
        }
        const coreColors = CORE_COLORS[scheme];
        for (const token of CORE_COLOR_TOKENS) {
            root.style.setProperty(`--${token}`, coreColors[token]);
        }
        root.classList.toggle("dark", scheme === "dark");
        root.style.colorScheme = scheme;
        root.dataset["theme"] = theme.id;
    }

    private followSystemScheme(): void {
        const query = this.darkSchemeQuery;
        if (query === null) {
            return;
        }
        const listener = (event: MediaQueryListEvent): void => {
            this.systemPrefersDark.set(event.matches);
        };
        query.addEventListener("change", listener);
        this.destroyRef.onDestroy(() => {
            query.removeEventListener("change", listener);
        });
    }

    private matchDarkScheme(): MediaQueryList | null {
        const view = this.document.defaultView;
        if (view === null || typeof view.matchMedia !== "function") {
            return null;
        }
        return view.matchMedia(DARK_SCHEME_QUERY);
    }

    private readMode(): ThemeMode {
        const stored = this.storage.read(THEME_MODE_STORAGE_KEY);
        return THEME_MODES.find((mode) => mode === stored) ?? "system";
    }
}
