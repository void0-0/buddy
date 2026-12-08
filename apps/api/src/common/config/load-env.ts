import { isDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { envSchema } from "./env.schema";
import type { Env } from "./env.schema";

/**
 * Validates `process.env` against {@link envSchema}. Throws with a readable summary of every invalid variable, so
 * the process exits before any connection is attempted.
 */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
    // Bun's `process.env` reports some unset variables (such as `TZ`) as present with an undefined value, which would
    // skip their default: validate a plain copy holding only the variables that are set.
    const variables = Object.fromEntries(Object.entries({ ...source }).filter(([, value]) => isDefined(value)));
    const env = envSchema(variables);
    if (env instanceof type.errors) {
        throw new Error(`Invalid environment configuration:\n${env.summary}`);
    }

    return env;
}
