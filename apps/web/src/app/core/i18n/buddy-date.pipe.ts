import { inject, Pipe } from "@angular/core";
import type { PipeTransform } from "@angular/core";

import { AppConfigService } from "../app-config/app-config.service";
import { formatDate } from "./format-date";
import type { DateInput } from "./format-date";
import { LanguageService } from "./language.service";

/** date-fns format used when none is given: the localized medium date (`Mar 15, 2026`, `15 mars 2026`). */
export const DEFAULT_DATE_PATTERN = "PP";

/**
 * `{{ value | buddyDate }}` / `{{ value | buddyDate: "d MMM" }}`: formats a date with date-fns in the active language
 * (`enCA` / `frCA`), see {@link formatDate}.
 *
 * Impure on purpose: the output follows the active language, which is not an argument, so a pure pipe would keep
 * showing the previous language. The last result is memoized, so a check without any change costs one comparison.
 */
@Pipe({
    name: "buddyDate",
    // oxlint-disable-next-line angular/no-pipe-impure -- the output depends on the active language (see above)
    pure: false
})
export class BuddyDatePipe implements PipeTransform {
    private readonly appConfig = inject(AppConfigService);
    private readonly languageService = inject(LanguageService);
    private lastKey = "";
    private lastResult = "";

    public transform(value: DateInput | null | undefined, pattern: string = DEFAULT_DATE_PATTERN): string {
        const language = this.languageService.language();
        const { timeZone } = this.appConfig.config();
        const key = `${language}|${timeZone}|${pattern}|${value instanceof Date ? value.getTime() : String(value)}`;
        if (key !== this.lastKey) {
            this.lastKey = key;
            this.lastResult = formatDate(value, pattern, language, timeZone);
        }
        return this.lastResult;
    }
}
