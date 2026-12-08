import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { THEME_ID_STORAGE_KEY, THEME_MODE_STORAGE_KEY, ThemeService } from "./theme.service";
import { provideTheme } from "./themes.token";
import { AURORA_THEME } from "./themes/aurora.theme";

interface FakeMediaQuery {
    readonly addEventListener: (type: string, listener: (event: { matches: boolean }) => void) => void;
    readonly emit: (matches: boolean) => void;
    matches: boolean;
    readonly removeEventListener: () => void;
}

function fakeDarkSchemeQuery(matches: boolean): FakeMediaQuery {
    const listeners: ((event: { matches: boolean }) => void)[] = [];
    const query: FakeMediaQuery = {
        addEventListener: (_type, listener) => {
            listeners.push(listener);
        },
        emit: (next) => {
            query.matches = next;
            for (const listener of listeners) {
                listener({ matches: next });
            }
        },
        matches,
        removeEventListener: vi.fn<() => void>()
    };
    return query;
}

const root = document.documentElement;

describe("the theme service", () => {
    let query: FakeMediaQuery;

    beforeEach(() => {
        localStorage.clear();
        root.className = "";
        root.removeAttribute("style");
        query = fakeDarkSchemeQuery(false);
        vi.stubGlobal(
            "matchMedia",
            vi.fn<(media: string) => FakeMediaQuery>(() => query)
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("writes the light palette and the core colors on the document root by default", () => {
        expect.hasAssertions();

        const service = TestBed.inject(ThemeService);
        TestBed.tick();

        expect(service.mode()).toBe("system");
        expect(service.colorScheme()).toBe("light");
        expect(root.classList.contains("dark")).toBe(false);
        expect(root.style.getPropertyValue("--primary")).toBe(AURORA_THEME.light.primary);
        expect(root.style.getPropertyValue("--tertiary")).toBe(AURORA_THEME.light.tertiary);
    });

    it("writes the fixed core colors after the palette", () => {
        expect.hasAssertions();

        TestBed.inject(ThemeService);
        TestBed.tick();

        expect(root.style.getPropertyValue("--success")).toBe("oklch(0.55 0.13 150)");
        expect(root.style.getPropertyValue("--budou-fur")).toBe("oklch(0.76 0.06 60)");
    });

    it("switches to dark, toggles the dark class and persists the mode", () => {
        expect.hasAssertions();

        const service = TestBed.inject(ThemeService);
        service.setMode("dark");
        TestBed.tick();

        expect(root.classList.contains("dark")).toBe(true);
        expect(root.style.getPropertyValue("--primary")).toBe(AURORA_THEME.dark.primary);
        expect(root.style.getPropertyValue("--destructive")).toBe("oklch(0.68 0.18 27)");
        expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe("dark");
    });

    it("follows the operating system in system mode", () => {
        expect.hasAssertions();

        const service = TestBed.inject(ThemeService);
        TestBed.tick();
        query.emit(true);
        TestBed.tick();

        expect(service.colorScheme()).toBe("dark");
        expect(root.classList.contains("dark")).toBe(true);

        service.setMode("light");
        TestBed.tick();

        expect(root.classList.contains("dark")).toBe(false);
    });

    it("restores the persisted mode and ignores an unknown one", () => {
        expect.hasAssertions();

        localStorage.setItem(THEME_MODE_STORAGE_KEY, "dark");

        expect(TestBed.inject(ThemeService).mode()).toBe("dark");

        TestBed.resetTestingModule();
        localStorage.setItem(THEME_MODE_STORAGE_KEY, "sepia");

        expect(TestBed.inject(ThemeService).mode()).toBe("system");
    });

    it("falls back to Aurora for an unknown theme id and never applies an invalid theme", () => {
        expect.hasAssertions();

        localStorage.setItem(THEME_ID_STORAGE_KEY, "missing");
        TestBed.configureTestingModule({
            providers: [
                provideTheme(AURORA_THEME),
                provideTheme({
                    ...AURORA_THEME,
                    id: "alarm",
                    light: { ...AURORA_THEME.light, primary: "oklch(0.6 0.2 30)" },
                    name: "Alarm"
                })
            ]
        });

        const service = TestBed.inject(ThemeService);

        expect(service.activeTheme().id).toBe("aurora");
        expect(service.availableThemes.map((theme) => theme.id)).toStrictEqual(["aurora"]);

        service.setTheme("alarm");

        expect(service.activeTheme().id).toBe("aurora");
        expect(localStorage.getItem(THEME_ID_STORAGE_KEY)).toBe("alarm");
    });
});
