import { describe, expect, it } from "vitest";

import { MIGRATIONS } from "./index";

describe("MIGRATIONS", () => {
    it("names every migration uniquely, prefixed by its timestamp", () => {
        expect.hasAssertions();

        const names = MIGRATIONS.map((migration) => migration.name);

        expect(new Set(names).size).toBe(names.length);
        expect(names.every((name) => /^\d{12}-[a-z0-9-]+$/u.test(name))).toBe(true);
    });

    it("lists the migrations in timestamp order", () => {
        expect.hasAssertions();

        const names = MIGRATIONS.map((migration) => migration.name);

        expect(names).toStrictEqual(names.toSorted((left, right) => left.localeCompare(right)));
    });
});
