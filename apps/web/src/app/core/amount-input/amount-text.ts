import { CENTS_MAX } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { LANGUAGE_LOCALES } from "../i18n/languages";
import type { Language } from "../i18n/languages";

const CENTS_PER_UNIT = 100;

/** Most fraction digits an amount can have: amounts are whole cents. */
const MAX_FRACTION_DIGITS = 2;

const editFormatters = new Map<Language, Intl.NumberFormat>();

/** What a typed amount reads as: cents, nothing typed, or text that is not an amount. */
export type ParsedAmount =
    | { readonly cents: number; readonly kind: "amount" }
    | { readonly kind: "empty" }
    | { readonly kind: "invalid" };

/**
 * Formats cents for editing in an input, in the active language, without the currency symbol: `1,234.50` in English,
 * `1 234,50` in French. Returns `""` for a missing value.
 */
export function formatAmountForInput(cents: number | null | undefined, language: Language): string {
    if (!isDefined(cents)) {
        return "";
    }
    let formatter = editFormatters.get(language);
    if (formatter === undefined) {
        formatter = new Intl.NumberFormat(LANGUAGE_LOCALES[language], {
            maximumFractionDigits: MAX_FRACTION_DIGITS,
            minimumFractionDigits: MAX_FRACTION_DIGITS
        });
        editFormatters.set(language, formatter);
    }
    return formatter.format(cents / CENTS_PER_UNIT);
}

/**
 * Reads a typed amount into cents, whatever the language it was typed in: `12`, `12.5`, `12,50`, `1,234.56`,
 * `1 234,56 $`, `$1234`. The last `.` or `,` is the decimal separator when one or two digits follow it; every other
 * separator (and any space or currency symbol) groups thousands. Negative amounts, more than two decimals and amounts
 * above `CENTS_MAX` are invalid.
 */
export function parseAmountInput(text: string): ParsedAmount {
    const cleaned = text.replaceAll(/[\s  $€£]/gu, "");
    if (cleaned === "") {
        return { kind: "empty" };
    }
    if (!/^[\d.,]+$/u.test(cleaned) || !/\d/u.test(cleaned)) {
        return { kind: "invalid" };
    }

    const lastSeparator = Math.max(cleaned.lastIndexOf("."), cleaned.lastIndexOf(","));
    let integerPart = cleaned;
    let fractionPart = "";
    if (lastSeparator >= 0) {
        const after = cleaned.slice(lastSeparator + 1);
        if (after.length <= MAX_FRACTION_DIGITS) {
            integerPart = cleaned.slice(0, lastSeparator);
            fractionPart = after;
        }
    }

    const integerDigits = integerPart.replaceAll(/[.,]/gu, "");
    if (!/^\d*$/u.test(integerDigits)) {
        return { kind: "invalid" };
    }
    const units = integerDigits === "" ? 0 : Number.parseInt(integerDigits, 10);
    const fraction = fractionPart === "" ? 0 : Number.parseInt(fractionPart.padEnd(MAX_FRACTION_DIGITS, "0"), 10);
    const cents = units * CENTS_PER_UNIT + fraction;
    if (!Number.isSafeInteger(cents) || cents > CENTS_MAX) {
        return { kind: "invalid" };
    }
    return { cents, kind: "amount" };
}
