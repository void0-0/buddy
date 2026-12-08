import { currencyCodeSchema } from "@buddy/contracts";
import { TZDate } from "@date-fns/tz";
import { type } from "arktype";
import { isValid } from "date-fns";

const booleanFlag = type("'true' | 'false'").pipe((value) => value === "true");

const port = type("string.integer.parse").to("1 <= number.integer <= 65535");

/** An IANA time zone name that `@date-fns/tz` can resolve, such as `America/Toronto`. */
const timeZone = type("string > 0").narrow(
    (value, ctx) => isValid(new TZDate(0, value)) || ctx.reject({ message: "must be an IANA time zone" })
);

/**
 * Environment variables read at boot. Every variable but the database password has a default, so `bun dist/main.js`
 * only needs `DB_PASSWORD` against a local MySQL.
 */
export const envSchema = type({
    // `process.env` holds every variable of the shell: keep only the ones declared here.
    "+": "delete",
    // Time of day (`HH:mm`, in `TZ`) at which the budget-month generation job runs.
    BUDGET_MONTH_JOB_TIME: type(/^(?:[01]\d|2[0-3]):[0-5]\d$/).default("04:00"),
    // Days before the end of a month from which the next budget month is generated.
    BUDGET_MONTH_LEAD_DAYS: type("string.integer.parse").to("0 <= number.integer <= 27").default("3"),
    // ISO 4217 code of the currency every amount is expressed in.
    CURRENCY: currencyCodeSchema.default("CAD"),
    // mysql2 refuses to fetch the server RSA key over plain TCP (caching_sha2_password). Enable only on a trusted
    // private network such as the docker-compose network; otherwise connect over TLS.
    DB_ALLOW_PUBLIC_KEY_RETRIEVAL: booleanFlag.default("false"),
    DB_HOST: "string > 0 = 'localhost'",
    // Runs the pending migrations at boot, before the API accepts requests.
    DB_MIGRATE_ON_START: booleanFlag.default("true"),
    DB_NAME: "string > 0 = 'buddy'",
    DB_PASSWORD: "string > 0",
    DB_PORT: port.default("3306"),
    DB_USER: "string > 0 = 'buddy'",
    PORT: port.default("3000"),
    // Time zone of every calendar computation (today, budget months, the job schedule).
    TZ: timeZone.default("America/Toronto")
});

export type Env = typeof envSchema.infer;
