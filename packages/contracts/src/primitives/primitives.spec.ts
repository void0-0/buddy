import { type } from "arktype";
import { getDay, parse } from "date-fns";
import { describe, expect, it } from "vitest";

import { CENTS_MAX, centsSchema } from "./cents.js";
import { entityIdSchema } from "./entity-id.js";
import { isoDateTimeSchema } from "./iso-date-time.js";
import { isoDateSchema } from "./iso-date.js";
import { monthSchema } from "./month.js";
import { NAME_MAX_LENGTH, nameSchema } from "./name.js";
import { WEEKDAYS, weekdaySchema } from "./weekday.js";

describe("isoDateSchema", () => {
    it.each(["2026-01-31", "2024-02-29", "2026-02-28", "2026-04-30", "1999-12-31"])("accepts %s", (value) => {
        expect.hasAssertions();
        expect(isoDateSchema(value)).toBe(value);
    });

    it.each([
        "2026-02-30",
        "2025-02-29",
        "2026-04-31",
        "2026-13-01",
        "2026-00-10",
        "2026-01-00",
        "2026-1-5",
        "26-01-05"
    ])("rejects %s", (value) => {
        expect.hasAssertions();
        expect(isoDateSchema(value)).toBeInstanceOf(type.errors);
    });

    it("rejects a date-time and a non-string", () => {
        expect.hasAssertions();
        expect(isoDateSchema("2026-01-05T00:00:00Z")).toBeInstanceOf(type.errors);
        expect(isoDateSchema(20_260_105)).toBeInstanceOf(type.errors);
    });
});

describe("monthSchema", () => {
    it.each(["2026-01", "2026-12", "2024-02"])("accepts %s", (value) => {
        expect.hasAssertions();
        expect(monthSchema(value)).toBe(value);
    });

    it.each(["2026-13", "2026-00", "2026-1", "2026-01-01", "202601"])("rejects %s", (value) => {
        expect.hasAssertions();
        expect(monthSchema(value)).toBeInstanceOf(type.errors);
    });
});

describe("isoDateTimeSchema", () => {
    it.each(["2026-03-01T14:05:00Z", "2026-03-01T09:05:00.123-05:00", "2024-02-29T23:59:59+01:00"])(
        "accepts %s",
        (value) => {
            expect.hasAssertions();
            expect(isoDateTimeSchema(value)).toBe(value);
        }
    );

    it.each(["2026-03-01", "2026-03-01T14:05Z", "2026-03-01T14:05:00", "2026-02-30T10:00:00Z", "2026-03-01T25:00:00Z"])(
        "rejects %s",
        (value) => {
            expect.hasAssertions();
            expect(isoDateTimeSchema(value)).toBeInstanceOf(type.errors);
        }
    );
});

describe("centsSchema", () => {
    it.each([0, 1, 123_456, CENTS_MAX])("accepts %d", (value) => {
        expect.hasAssertions();
        expect(centsSchema(value)).toBe(value);
    });

    it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, CENTS_MAX + 1, 2 ** 53, "100"])("rejects %s", (value) => {
        expect.hasAssertions();
        expect(centsSchema(value)).toBeInstanceOf(type.errors);
    });
});

describe("nameSchema", () => {
    it("accepts a name up to the maximum length", () => {
        expect.hasAssertions();
        expect(nameSchema("Rent")).toBe("Rent");
        expect(nameSchema("a".repeat(NAME_MAX_LENGTH))).toBe("a".repeat(NAME_MAX_LENGTH));
    });

    it.each(["", "   ", "a".repeat(NAME_MAX_LENGTH + 1)])("rejects %j", (value) => {
        expect.hasAssertions();
        expect(nameSchema(value)).toBeInstanceOf(type.errors);
    });
});

describe("entityIdSchema", () => {
    it("accepts a UUID v7", () => {
        expect.hasAssertions();
        expect(entityIdSchema("019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b")).toBe("019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b");
        expect(entityIdSchema("019B0E2A-3C4D-7E5F-BA6B-7C8D9E0F1A2B")).toBe("019B0E2A-3C4D-7E5F-BA6B-7C8D9E0F1A2B");
    });

    it.each([
        "6f1c1d2e-7a1b-4c3d-9e8f-0a1b2c3d4e5f",
        "019b0e2a-3c4d-6e5f-8a6b-7c8d9e0f1a2b",
        "019b0e2a-3c4d-7e5f-ca6b-7c8d9e0f1a2b",
        "019b0e2a3c4d7e5f8a6b7c8d9e0f1a2b",
        "42"
    ])("rejects %s (not a UUID v7)", (value) => {
        expect.hasAssertions();
        expect(entityIdSchema(value)).toBeInstanceOf(type.errors);
    });
});

describe("weekdaySchema", () => {
    it("orders the weekdays like date-fns getDay", () => {
        expect.hasAssertions();

        // 2026-03-01 is a Sunday.
        const sunday = parse("2026-03-01", "yyyy-MM-dd", new Date(0));

        expect(WEEKDAYS[getDay(sunday)]).toBe("sunday");
        expect(WEEKDAYS).toHaveLength(7);
    });

    it("rejects an unknown weekday", () => {
        expect.hasAssertions();
        expect(weekdaySchema("friday")).toBe("friday");
        expect(weekdaySchema("Friday")).toBeInstanceOf(type.errors);
    });
});
