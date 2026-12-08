import { TZDate } from "@date-fns/tz";
import { type } from "arktype";
import { isValid, parse } from "date-fns";

/** date-fns format of a {@link Month}. */
export const MONTH_FORMAT = "yyyy-MM";

// date-fns only reads the reference date for fields missing from the format; the day is not used.
const REFERENCE_DATE = new TZDate(0, "UTC");

/** A calendar month, `YYYY-MM` (for example the month of a budget month). */
export const monthSchema = type(/^\d{4}-\d{2}$/).narrow(
    (value, ctx) =>
        isValid(parse(value, MONTH_FORMAT, REFERENCE_DATE)) ||
        ctx.reject({ message: "must be an existing calendar month (YYYY-MM)" })
);

export type Month = typeof monthSchema.infer;
