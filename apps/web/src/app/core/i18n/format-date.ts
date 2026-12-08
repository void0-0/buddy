import { tz } from "@date-fns/tz";
import { isDefined } from "@recursyve/nice-ts-utils";
import { format, isValid, parseISO } from "date-fns";

import { DATE_FNS_LOCALES } from "./languages";
import type { Language } from "./languages";

/**
 * A value `buddyDate` formats:
 * - a calendar value, an ISO string without a time (`YYYY-MM-DD`, `YYYY-MM`), formatted as is in any zone;
 * - an ISO date-time (`2026-03-01T03:30:00.000Z`); without an offset it is read in the instance time zone;
 * - an instant, as a `Date` or a timestamp in milliseconds (`number`).
 */
export type DateInput = Date | number | string;

/**
 * Formats a date with date-fns in the locale of `language`. A calendar value (no `T`) is never moved to another time
 * zone, so `2026-03` stays March wherever the browser is; a date-time or an instant is shown in `timeZone`, the instance
 * time zone. Returns `""` for a missing or invalid value.
 */
export function formatDate(
    value: DateInput | null | undefined,
    pattern: string,
    language: Language,
    timeZone: string
): string {
    if (!isDefined(value)) {
        return "";
    }
    let date: Date;
    if (typeof value === "string") {
        date = value.includes("T") ? parseISO(value, { in: tz(timeZone) }) : parseISO(value);
    } else {
        date = tz(timeZone)(value);
    }
    if (!isValid(date)) {
        return "";
    }
    return format(date, pattern, { locale: DATE_FNS_LOCALES[language] });
}
