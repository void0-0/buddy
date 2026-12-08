import type { ModuleWithProviders } from "@angular/core";
import { TranslocoTestingModule } from "@jsverse/transloco";

import en from "../../public/i18n/en.json";
import fr from "../../public/i18n/fr.json";

/** Transloco with the real translation files preloaded, English active: add it to a spec's `imports`. */
export function translocoTesting(): ModuleWithProviders<TranslocoTestingModule> {
    return TranslocoTestingModule.forRoot({
        langs: { en, fr },
        preloadLangs: true,
        translocoConfig: { availableLangs: ["en", "fr"], defaultLang: "en", reRenderOnLangChange: true }
    });
}
