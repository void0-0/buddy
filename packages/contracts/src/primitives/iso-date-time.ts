import { type } from "arktype";
import { isValid, parseISO } from "date-fns";

/**
 * An instant, as an ISO 8601 date-time with seconds and an explicit offset (`2026-03-01T14:05:00Z`,
 * `2026-03-01T09:05:00.000-05:00`). Used for timestamps such as `generatedAt`, `archivedAt` and `paidAt`.
 */
export const isoDateTimeSchema = type(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/
).narrow((value, ctx) => isValid(parseISO(value)) || ctx.reject({ message: "must be an existing ISO 8601 date-time" }));

export type IsoDateTime = typeof isoDateTimeSchema.infer;
