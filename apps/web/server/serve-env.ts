import { isDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

const port = type("string.integer.parse").to("1 <= number.integer <= 65535");

/**
 * Base URL of the API, `http(s)://host[:port]` with no path, query or fragment: every `/api/...` request is sent to the
 * same path on it. A trailing slash is dropped.
 */
const upstream = type("string.url.parse").pipe((url, ctx) => {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        return ctx.error("an http:// or https:// URL");
    }
    if (url.pathname !== "/" || url.search !== "" || url.hash !== "" || url.username !== "" || url.password !== "") {
        return ctx.error("a URL with no path, query, fragment or credentials (e.g. http://api:3000)");
    }
    return url.origin;
});

/** Environment of the web server (`server/serve.ts`). Every variable has a default. */
export const serveEnvSchema = type({
    // `process.env` holds every variable of the shell: keep only the ones declared here.
    "+": "delete",
    // Base URL of the API that `/api/*` (HTTP and WebSocket) is proxied to.
    API_UPSTREAM: upstream.default("http://api:3000"),
    // Port the web server listens on.
    PORT: port.default("8080"),
    // Directory of the Angular browser build, relative to the working directory.
    STATIC_ROOT: "string > 0 = 'dist/web/browser'"
});

export type ServeEnv = typeof serveEnvSchema.infer;

/** Validates the environment of the web server. Throws with a readable summary of every invalid variable. */
export function loadServeEnv(source: Record<string, string | undefined>): ServeEnv {
    // Bun's `process.env` may report unset variables as present with an undefined value: keep only the set ones.
    const variables = Object.fromEntries(Object.entries({ ...source }).filter(([, value]) => isDefined(value)));
    const env = serveEnvSchema(variables);
    if (env instanceof type.errors) {
        throw new Error(`Invalid environment configuration:\n${env.summary}`);
    }
    return env;
}
