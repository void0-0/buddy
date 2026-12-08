import { type } from "arktype";

import { envSchema } from "./env.schema";
import type { Env } from "./env.schema";

/**
 * Validates `process.env` against {@link envSchema}. Throws with a readable summary of every invalid variable, so
 * the process exits before any connection is attempted.
 */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
    const env = envSchema(source);
    if (env instanceof type.errors) {
        throw new Error(`Invalid environment configuration:\n${env.summary}`);
    }

    return env;
}
