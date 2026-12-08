import { describe, expect, it } from "vitest";

import { loadEnv } from "./load-env";

describe("loadEnv", () => {
    it("applies the defaults", () => {
        expect.hasAssertions();
        expect(loadEnv({ DB_PASSWORD: "secret" })).toStrictEqual({
            BUDGET_MONTH_JOB_TIME: "04:00",
            BUDGET_MONTH_LEAD_DAYS: 3,
            CURRENCY: "CAD",
            DB_ALLOW_PUBLIC_KEY_RETRIEVAL: false,
            DB_HOST: "localhost",
            DB_MIGRATE_ON_START: true,
            DB_NAME: "buddy",
            DB_PASSWORD: "secret",
            DB_PORT: 3306,
            DB_USER: "buddy",
            PORT: 3000,
            TZ: "America/Toronto"
        });
    });

    it("parses explicit values", () => {
        expect.hasAssertions();
        expect(
            loadEnv({
                BUDGET_MONTH_JOB_TIME: "23:59",
                BUDGET_MONTH_LEAD_DAYS: "0",
                CURRENCY: "EUR",
                DB_ALLOW_PUBLIC_KEY_RETRIEVAL: "true",
                DB_MIGRATE_ON_START: "false",
                DB_PASSWORD: "secret",
                TZ: "Europe/Paris"
            })
        ).toMatchObject({
            BUDGET_MONTH_JOB_TIME: "23:59",
            BUDGET_MONTH_LEAD_DAYS: 0,
            CURRENCY: "EUR",
            DB_ALLOW_PUBLIC_KEY_RETRIEVAL: true,
            DB_MIGRATE_ON_START: false,
            TZ: "Europe/Paris"
        });
    });

    it("applies the default of a variable present with an undefined value", () => {
        expect.hasAssertions();
        expect(loadEnv({ DB_PASSWORD: "secret", TZ: undefined })).toMatchObject({ TZ: "America/Toronto" });
    });

    it("ignores variables it does not know", () => {
        expect.hasAssertions();
        expect(loadEnv({ DB_PASSWORD: "secret", HOME: "/root" })).not.toHaveProperty("HOME");
    });

    it("rejects a missing password and an out-of-range port", () => {
        expect.hasAssertions();
        expect(() => loadEnv({ PORT: "70000" })).toThrow(/DB_PASSWORD[\s\S]*PORT|PORT[\s\S]*DB_PASSWORD/);
    });

    it.each([
        ["TZ", "Mars/Olympus"],
        ["CURRENCY", "cad"],
        ["BUDGET_MONTH_LEAD_DAYS", "28"],
        ["BUDGET_MONTH_JOB_TIME", "24:00"],
        ["DB_MIGRATE_ON_START", "yes"]
    ])("rejects %s=%s with a readable message", (name, value) => {
        expect.hasAssertions();
        expect(() => loadEnv({ DB_PASSWORD: "secret", [name]: value })).toThrow(
            new RegExp(`Invalid environment configuration:\\n.*${name}`, "u")
        );
    });
});
