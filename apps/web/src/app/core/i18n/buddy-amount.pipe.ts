import { inject, Pipe } from "@angular/core";
import type { PipeTransform } from "@angular/core";

import { AppConfigService } from "../app-config/app-config.service";
import { formatAmount } from "./format-amount";
import { LanguageService } from "./language.service";

/**
 * `{{ amountCents | buddyAmount }}`: formats an amount in cents in the instance currency and the active language, see
 * {@link formatAmount}.
 *
 * Impure on purpose, like `buddyDate`: the output follows the active language and the currency, which are not
 * arguments. The last result is memoized.
 */
@Pipe({
    name: "buddyAmount",
    // oxlint-disable-next-line angular/no-pipe-impure -- the output depends on the active language (see above)
    pure: false
})
export class BuddyAmountPipe implements PipeTransform {
    private readonly appConfig = inject(AppConfigService);
    private readonly languageService = inject(LanguageService);
    private lastKey = "";
    private lastResult = "";

    public transform(cents: number | null | undefined): string {
        const language = this.languageService.language();
        const { currency } = this.appConfig.config();
        const key = `${language}|${currency}|${String(cents)}`;
        if (key !== this.lastKey) {
            this.lastKey = key;
            this.lastResult = formatAmount(cents, language, currency);
        }
        return this.lastResult;
    }
}
