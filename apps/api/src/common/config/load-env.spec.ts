import { describe, expect, it } from "vitest";

import { loadEnv } from "./load-env";

describe("loadEnv", () => {
    it("applies the local-development defaults", () => {
        expect.hasAssertions();
        expect(loadEnv({ DB_PASSWORD: "secret" })).toStrictEqual({
            DB_ALLOW_PUBLIC_KEY_RETRIEVAL: false,
            DB_HOST: "localhost",
            DB_NAME: "buddy",
            DB_PASSWORD: "secret",
            DB_PORT: 3306,
            DB_USER: "buddy",
            PORT: 3000
        });
    });

    it("rejects a missing password and an out-of-range port", () => {
        expect.hasAssertions();
        expect(() => loadEnv({ PORT: "70000" })).toThrow(/DB_PASSWORD|PORT/);
    });
});
