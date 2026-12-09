import { describe, expect, it } from "vitest";

import { reorderedSortOrders } from "./reorder-participants";

describe("reorderedSortOrders", () => {
    it("swaps two distinct orders", () => {
        expect.hasAssertions();
        expect(
            reorderedSortOrders(
                [
                    { id: "a", sortOrder: 3 },
                    { id: "b", sortOrder: 7 },
                    { id: "c", sortOrder: 9 }
                ],
                "b",
                -1
            )
        ).toStrictEqual(
            new Map([
                ["b", 3],
                ["a", 7]
            ])
        );
    });

    it("renumbers everyone with distinct orders when orders tie", () => {
        expect.hasAssertions();
        expect(
            reorderedSortOrders(
                [
                    { id: "a", sortOrder: 0 },
                    { id: "b", sortOrder: 0 },
                    { id: "c", sortOrder: 0 }
                ],
                "a",
                1
            )
        ).toStrictEqual(
            new Map([
                ["a", 1],
                ["c", 2]
            ])
        );
    });

    it("does nothing for an impossible move", () => {
        expect.hasAssertions();
        expect(reorderedSortOrders([{ id: "a", sortOrder: 0 }], "a", -1).size).toBe(0);
    });
});
