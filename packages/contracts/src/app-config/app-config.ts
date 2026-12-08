import { type } from "arktype";

/** An ISO 4217 currency code, such as `CAD`. */
export const currencyCodeSchema = type(/^[A-Z]{3}$/);

export type CurrencyCode = typeof currencyCodeSchema.infer;

/**
 * `GET /api/app-config` response: the instance settings the web app needs to display data, read from the API
 * environment. `currency` formats every amount, and `timeZone` (IANA) is the zone of every calendar computation, so
 * "today" on the web is the API's today.
 */
export const appConfigResponseSchema = type({
    "+": "delete",
    currency: currencyCodeSchema,
    timeZone: "string > 0"
});

export type AppConfigResponse = typeof appConfigResponseSchema.infer;
