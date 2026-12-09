import { CENTS_MAX } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { LANGUAGE_LOCALES } from "../i18n/languages";
import type { Language } from "../i18n/languages";

const CENTS_PER_UNIT = 100;

/** Most fraction digits an amount can have: amounts are whole cents. */
const MAX_FRACTION_DIGITS = 2;

/** A number with both a thousands group and decimals, to read the separators from. */
const SEPARATORS_SAMPLE = 1234.5;

const editFormatters = new Map<Language, Intl.NumberFormat>();

/** The characters an amount is typed with in a language: the decimal mark and the thousands separator. */
export interface AmountSeparators {
    readonly decimalMarker: string;
    readonly thousandSeparator: string;
}

/** What a typed amount reads as: cents, nothing typed, or text that is not an amount. */
export type ParsedAmount =
    | { readonly cents: number; readonly kind: "amount" }
    | { readonly kind: "empty" }
    | { readonly kind: "invalid" };

/**
 * The separators {@link formatAmountForInput} writes in a language, read from the same `Intl.NumberFormat`, so an
 * input mask types exactly the characters the formatted amount shows (`,` and `.` in English; a space and `,` in
 * French).
 */
export function amountSeparators(language: Language): AmountSeparators {
    const parts = editFormatter(language).formatToParts(SEPARATORS_SAMPLE);
    return {
        decimalMarker: parts.find((part) => part.type === "decimal")?.value ?? ".",
        thousandSeparator: inputGroupSeparator(parts.find((part) => part.type === "group")?.value ?? "")
    };
}

/**
 * Formats cents for editing in an input, in the active language, without the currency symbol: `1,234.50` in English,
 * `1 234,50` in French. A thousands separator that is a space of any kind (French no-break spaces) is written as a
 * plain space: the amount mask (ngx-mask 22.3.2) drops a decimal mark typed after a no-break space group. Returns `""`
 * for a missing value.
 */
export function formatAmountForInput(cents: number | null | undefined, language: Language): string {
    if (!isDefined(cents)) {
        return "";
    }
    return editFormatter(language)
        .formatToParts(cents / CENTS_PER_UNIT)
        .map((part) => (part.type === "group" ? inputGroupSeparator(part.value) : part.value))
        .join("");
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

function editFormatter(language: Language): Intl.NumberFormat {
    let formatter = editFormatters.get(language);
    if (formatter === undefined) {
        formatter = new Intl.NumberFormat(LANGUAGE_LOCALES[language], {
            maximumFractionDigits: MAX_FRACTION_DIGITS,
            minimumFractionDigits: MAX_FRACTION_DIGITS
        });
        editFormatters.set(language, formatter);
    }
    return formatter;
}

/** The thousands separator typed in an input: a plain space for any kind of space, else the one of `Intl`. */
function inputGroupSeparator(group: string): string {
    return /^\s$/u.test(group) ? " " : group;
}
