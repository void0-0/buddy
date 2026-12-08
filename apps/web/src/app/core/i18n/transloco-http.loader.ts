import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import type { Translation, TranslocoLoader } from "@jsverse/transloco";
import type { Observable } from "rxjs";

/** Loads `public/i18n/<language>.json`, relative to the base href. */
@Service()
export class TranslocoHttpLoader implements TranslocoLoader {
    private readonly http = inject(HttpClient);

    public getTranslation(language: string): Observable<Translation> {
        return this.http.get<Translation>(`i18n/${language}.json`);
    }
}
