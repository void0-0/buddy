import type { Weekday } from "@buddy/contracts";
import type { Day } from "date-fns";

import { DATE_FNS_LOCALES } from "../../core/i18n/languages";
import type { Language } from "../../core/i18n/languages";

/** The date-fns `Day` index of each weekday (`0` is Sunday). */
const DAY_INDEXES: Readonly<Record<Weekday, Day>> = {
    friday: 5,
    monday: 1,
    saturday: 6,
    sunday: 0,
    thursday: 4,
    tuesday: 2,
    wednesday: 3
};

/** The highest day of a month. */
export const MAX_DAY_OF_MONTH = 31;

/** The days of a month, 1 to 31. */
export const DAYS_OF_MONTH: readonly number[] = Array.from({ length: MAX_DAY_OF_MONTH }, (_, index) => index + 1);

/**
 * A day of the month as said in a date: `1st`, `22nd` in English (date-fns locale); `1er`, `22` in French, where only
 * the first day takes an ordinal ("le 1er", "le 22").
 */
export function ordinalDay(day: number, language: Language): string {
    if (language === "fr") {
        return day === 1 ? "1er" : String(day);
    }
    return DATE_FNS_LOCALES[language].localize.ordinalNumber(day);
}

/** The name of a weekday in the language's date-fns locale: `Friday` / `vendredi`. */
export function weekdayName(weekday: Weekday, language: Language): string {
    return DATE_FNS_LOCALES[language].localize.day(DAY_INDEXES[weekday]);
}
