import { describe, expect, it } from "vitest";

import { assertAccountUnused } from "./account-usages";
import { AccountInUseException } from "./exceptions/account-in-use.exception";

const RENT_ID = "019b0e2a-d6e7-78f9-84a5-708192a3b4c5";
const GROCERIES_ID = "019b0e2a-e7f8-790a-85b6-8192a3b4c5d6";

describe("assertAccountUnused", () => {
    it("accepts an account no expense uses", () => {
        expect.hasAssertions();
        expect(() => {
            assertAccountUnused([], []);
        }).not.toThrow();
    });

    it("lists the fixed, then the variable expenses using the account", () => {
        expect.hasAssertions();

        let error: unknown;
        try {
            assertAccountUnused([{ id: RENT_ID, name: "Rent" }], [{ id: GROCERIES_ID, name: "Groceries" }]);
        } catch (caught) {
            error = caught;
        }

        expect(error).toBeInstanceOf(AccountInUseException);
        expect((error as AccountInUseException).toResponse()).toStrictEqual({
            code: "ACCOUNT_IN_USE",
            expenses: [
                { id: RENT_ID, kind: "fixed", name: "Rent" },
                { id: GROCERIES_ID, kind: "variable", name: "Groceries" }
            ],
            message: "The account is the destination of 2 expense(s): change or delete them first"
        });
    });
});
