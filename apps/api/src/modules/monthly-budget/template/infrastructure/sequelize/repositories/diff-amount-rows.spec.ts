import { describe, expect, it } from "vitest";

import { diffAmountRows } from "./diff-amount-rows";

const STORED = [
    { amountCents: 100, id: "a", participantId: "alex" },
    { amountCents: 200, id: "s", participantId: "sam" },
    { amountCents: 300, id: "k", participantId: "kim" }
];

describe("diffAmountRows", () => {
    it("updates changed amounts in place, creates new rows and removes the rows no longer wanted", () => {
        expect.hasAssertions();
        expect(
            diffAmountRows(
                STORED,
                [
                    { amountCents: 100, id: "new-a", participantId: "alex" },
                    { amountCents: 250, id: "new-s", participantId: "sam" },
                    { amountCents: 50, id: "new-j", participantId: "jo" }
                ],
                (row) => row.participantId
            )
        ).toStrictEqual({
            created: [{ amountCents: 50, id: "new-j", participantId: "jo" }],
            removedIds: ["k"],
            updated: [{ amountCents: 250, id: "s" }]
        });
    });

    it("writes nothing when nothing changed", () => {
        expect.hasAssertions();
        expect(diffAmountRows(STORED, STORED, (row) => row.participantId)).toStrictEqual({
            created: [],
            removedIds: [],
            updated: []
        });
    });
});
