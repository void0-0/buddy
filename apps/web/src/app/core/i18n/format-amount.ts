import { isDefined } from "@recursyve/nice-ts-utils";

import { LANGUAGE_LOCALES } from "./languages";
import type { Language } from "./languages";

const CENTS_PER_UNIT = 100;

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an amount in cents as currency, with `Intl.NumberFormat` in the locale of `language` (`$1,234.56` in English,
 * `1 234,56 $` in French for `CAD`). Returns `""` for a missing value.
 */
export function formatAmount(cents: number | null | undefined, language: Language, currency: string): string {
    if (!isDefined(cents)) {
        return "";
    }
    const locale = LANGUAGE_LOCALES[language];
    const key = `${locale}|${currency}`;
    let formatter = formatters.get(key);
    if (formatter === undefined) {
        formatter = new Intl.NumberFormat(locale, { currency, style: "currency" });
        formatters.set(key, formatter);
    }
    return formatter.format(cents / CENTS_PER_UNIT);
}
