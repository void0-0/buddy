import { UniqueConstraintError, ValidationError } from "sequelize";
import { describe, expect, it } from "vitest";

import { isUniqueIndexViolation } from "./is-unique-index-violation";

function duplicate(index: string): UniqueConstraintError {
    const parent = Object.assign(new Error(`Duplicate entry 'x' for key 'settings.${index}'`), { sql: "INSERT" });
    return new UniqueConstraintError({ fields: { [index]: "x" }, message: "Validation error", parent });
}

describe("isUniqueIndexViolation", () => {
    it("recognizes a duplicate in the given index", () => {
        expect.hasAssertions();

        expect(isUniqueIndexViolation(duplicate("settings_active_scope_key"), "settings_active_scope_key")).toBe(true);
    });

    it("ignores a duplicate in another index", () => {
        expect.hasAssertions();

        expect(isUniqueIndexViolation(duplicate("PRIMARY"), "settings_active_scope_key")).toBe(false);
    });

    it("ignores other errors", () => {
        expect.hasAssertions();

        expect(isUniqueIndexViolation(new ValidationError("invalid", []), "settings_active_scope_key")).toBe(false);
        expect(isUniqueIndexViolation(new Error("boom"), "settings_active_scope_key")).toBe(false);
    });
});
