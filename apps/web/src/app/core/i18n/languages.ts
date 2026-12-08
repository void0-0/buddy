import type { Locale } from "date-fns";
import { enCA, frCA } from "date-fns/locale";

/** The languages of the UI. Every translation file (`public/i18n/<language>.json`) has the same keys. */
export const LANGUAGES = ["en", "fr"] as const;

export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "en";

/** `localStorage` key of the chosen language. */
export const LANGUAGE_STORAGE_KEY = "buddy.language";

/** The BCP 47 locale of each language: Canadian English and Canadian French. */
export const LANGUAGE_LOCALES: Readonly<Record<Language, string>> = { en: "en-CA", fr: "fr-CA" };

/** The date-fns locale of each language. */
export const DATE_FNS_LOCALES: Readonly<Record<Language, Locale>> = { en: enCA, fr: frCA };

/** Narrows a string to a supported language. */
export function isLanguage(value: string): value is Language {
    return LANGUAGES.some((language) => language === value);
}

/**
 * The language to start with: the stored choice if it is supported, else the first browser language whose primary
 * subtag is supported (`fr-CA` → `fr`), else {@link DEFAULT_LANGUAGE}.
 */
export function resolveInitialLanguage(stored: string | null, browserLanguages: readonly string[]): Language {
    if (stored !== null && isLanguage(stored)) {
        return stored;
    }
    for (const browserLanguage of browserLanguages) {
        const primary = browserLanguage.toLowerCase().split("-")[0] ?? "";
        if (isLanguage(primary)) {
            return primary;
        }
    }
    return DEFAULT_LANGUAGE;
}
