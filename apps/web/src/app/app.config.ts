import { provideHttpClient, withFetch, withInterceptors } from "@angular/common/http";
import type { ApplicationConfig } from "@angular/core";
import {
    inject,
    isDevMode,
    provideAppInitializer,
    provideBrowserGlobalErrorListeners,
    provideZonelessChangeDetection
} from "@angular/core";
import { provideRouter, withComponentInputBinding } from "@angular/router";
import { provideApiConfiguration } from "@buddy/api-client";
import { provideTransloco } from "@jsverse/transloco";
import { provideSpartanHlm } from "@spartan-ng/helm/utils";

import { routes } from "./app.routes";
import { AppConfigService } from "./core/app-config/app-config.service";
import { LanguageService } from "./core/i18n/language.service";
import { DEFAULT_LANGUAGE, LANGUAGES } from "./core/i18n/languages";
import { TranslocoHttpLoader } from "./core/i18n/transloco-http.loader";
import { provideBuddyModules } from "./core/modules/buddy-module";
import { realtimeOriginInterceptor } from "./core/realtime/realtime-origin.interceptor";
import { setupRequiredInterceptor } from "./core/setup/setup-required.interceptor";
import { ThemeService } from "./core/theme/theme.service";
import { provideTheme } from "./core/theme/themes.token";
import { BUILT_IN_THEMES } from "./core/theme/themes/built-in-themes";
import { INSTALLED_MODULES } from "./installed-modules";

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideZonelessChangeDetection(),
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withFetch(), withInterceptors([realtimeOriginInterceptor, setupRequiredInterceptor])),
        // Generated paths already start with `/api`: calls stay on the page origin (proxied to the API).
        provideApiConfiguration(""),
        provideTransloco({
            config: {
                availableLangs: [...LANGUAGES],
                defaultLang: DEFAULT_LANGUAGE,
                fallbackLang: DEFAULT_LANGUAGE,
                missingHandler: { useFallbackTranslation: true },
                prodMode: !isDevMode(),
                reRenderOnLangChange: true
            },
            loader: TranslocoHttpLoader
        }),
        provideSpartanHlm(),
        ...BUILT_IN_THEMES.map((theme) => provideTheme(theme)),
        provideBuddyModules(INSTALLED_MODULES),
        provideAppInitializer(async () => {
            inject(ThemeService);
            await Promise.all([inject(LanguageService).initialize(), inject(AppConfigService).load()]);
        })
    ]
};
