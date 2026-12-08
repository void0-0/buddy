import { DOCUMENT, inject, Service, signal } from "@angular/core";
import { TranslocoService } from "@jsverse/transloco";
import { firstValueFrom } from "rxjs";

import { BrowserStorage } from "../storage/browser-storage.service";
import { DEFAULT_LANGUAGE, LANGUAGE_LOCALES, LANGUAGE_STORAGE_KEY, resolveInitialLanguage } from "./languages";
import type { Language } from "./languages";

/**
 * The active UI language: the stored choice, else the browser language, else English. Changing it switches Transloco,
 * persists the choice and updates `<html lang>`.
 */
@Service()
export class LanguageService {
    private readonly document = inject(DOCUMENT);
    private readonly storage = inject(BrowserStorage);
    private readonly transloco = inject(TranslocoService);
    private readonly languageState = signal<Language>(DEFAULT_LANGUAGE);

    public readonly language = this.languageState.asReadonly();

    /** Picks the initial language and loads its translations; the app starts once this resolves. */
    public async initialize(): Promise<void> {
        const browserLanguages = this.document.defaultView?.navigator.languages ?? [];
        const language = resolveInitialLanguage(this.storage.read(LANGUAGE_STORAGE_KEY), browserLanguages);
        this.activate(language);
        await firstValueFrom(this.transloco.load(language));
    }

    public setLanguage(language: Language): void {
        this.activate(language);
        this.storage.write(LANGUAGE_STORAGE_KEY, language);
    }

    /** The BCP 47 locale of the active language (`en-CA`, `fr-CA`). */
    public locale(): string {
        return LANGUAGE_LOCALES[this.languageState()];
    }

    private activate(language: Language): void {
        this.languageState.set(language);
        this.transloco.setActiveLang(language);
        this.document.documentElement.lang = LANGUAGE_LOCALES[language];
    }
}
