import { TZDate } from "@date-fns/tz";
import { type } from "arktype";
import { isValid, parse } from "date-fns";

/** date-fns format of an {@link IsoDate}. */
export const ISO_DATE_FORMAT = "yyyy-MM-dd";

// date-fns only reads the reference date for fields missing from the format; every field is present here.
const REFERENCE_DATE = new TZDate(0, "UTC");

/**
 * A calendar date, `YYYY-MM-DD`, without time or time zone. The date must exist in the calendar: `2026-02-30` and
 * `2025-02-29` are rejected (checked with date-fns).
 */
export const isoDateSchema = type(/^\d{4}-\d{2}-\d{2}$/).narrow(
    (value, ctx) =>
        isValid(parse(value, ISO_DATE_FORMAT, REFERENCE_DATE)) ||
        ctx.reject({ message: "must be an existing calendar date (YYYY-MM-DD)" })
);

export type IsoDate = typeof isoDateSchema.infer;
