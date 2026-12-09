import { describe, expect, it } from "vitest";

import { revertChange } from "./revert-change";

describe("revertChange", () => {
    it("puts back only the changed fields of the refused row", () => {
        expect.hasAssertions();

        const original = { amountCents: 100, id: "a", name: "Rent" };
        const current = [
            { amountCents: 999, id: "a", name: "Rent (renamed meanwhile)" },
            { amountCents: 50, id: "b", name: "Hydro" }
        ];

        expect(revertChange(current, original, { amountCents: 999 })).toStrictEqual([
            { amountCents: 100, id: "a", name: "Rent (renamed meanwhile)" },
            { amountCents: 50, id: "b", name: "Hydro" }
        ]);
    });

    it("leaves a row removed meanwhile removed", () => {
        expect.hasAssertions();
        expect(revertChange([{ id: "b", name: "Hydro" }], { id: "a", name: "Rent" }, { name: "Loyer" })).toStrictEqual([
            { id: "b", name: "Hydro" }
        ]);
    });
});
