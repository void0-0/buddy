import { type } from "arktype";

/**
 * Environment variables read at boot. Every variable but the database password has a local-development default,
 * so `bun dist/main.js` only needs `DB_PASSWORD` against a local MySQL.
 */
export const envSchema = type({
    // mysql2 refuses to fetch the server RSA key over plain TCP (caching_sha2_password). Enable only on a trusted
    // private network such as the docker-compose network; otherwise connect over TLS.
    DB_ALLOW_PUBLIC_KEY_RETRIEVAL: type("'true' | 'false'")
        .pipe((value) => value === "true")
        .default("false"),
    DB_HOST: "string > 0 = 'localhost'",
    DB_NAME: "string > 0 = 'buddy'",
    DB_PASSWORD: "string > 0",
    DB_PORT: type("string.integer.parse").to("1 <= number.integer <= 65535").default("3306"),
    DB_USER: "string > 0 = 'buddy'",
    PORT: type("string.integer.parse").to("1 <= number.integer <= 65535").default("3000")
});

export type Env = typeof envSchema.infer;
