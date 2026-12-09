import { describe, expect, it } from "vitest";

import { loadServeEnv } from "./serve-env";

describe("loadServeEnv", () => {
    it("applies the defaults", () => {
        expect.hasAssertions();
        expect(loadServeEnv({})).toStrictEqual({
            API_UPSTREAM: "http://api:3000",
            PORT: 8080,
            STATIC_ROOT: "dist/web/browser"
        });
    });

    it("parses explicit values and drops a trailing slash", () => {
        expect.hasAssertions();
        expect(
            loadServeEnv({ API_UPSTREAM: "https://buddy-api.lan:8443/", PORT: "80", STATIC_ROOT: "/srv/browser" })
        ).toStrictEqual({ API_UPSTREAM: "https://buddy-api.lan:8443", PORT: 80, STATIC_ROOT: "/srv/browser" });
    });

    it("applies the default of a variable present with an undefined value", () => {
        expect.hasAssertions();
        expect(loadServeEnv({ PORT: undefined })).toMatchObject({ PORT: 8080 });
    });

    it("ignores variables it does not know", () => {
        expect.hasAssertions();
        expect(loadServeEnv({ HOME: "/home/bun" })).not.toHaveProperty("HOME");
    });

    it.each([
        ["PORT", "0"],
        ["PORT", "65536"],
        ["PORT", "web"],
        ["API_UPSTREAM", "api:3000"],
        ["API_UPSTREAM", "ftp://api:3000"],
        ["API_UPSTREAM", "http://api:3000/api"],
        ["API_UPSTREAM", "http://api:3000?x=1"],
        ["API_UPSTREAM", "http://user:secret@api:3000"],
        ["STATIC_ROOT", ""]
    ])("rejects %s=%s with a readable message", (name, value) => {
        expect.hasAssertions();
        expect(() => loadServeEnv({ [name]: value })).toThrow(
            new RegExp(`Invalid environment configuration:\\n.*${name}`, "u")
        );
    });
});
