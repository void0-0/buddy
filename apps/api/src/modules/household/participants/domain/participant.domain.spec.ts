import { PARTICIPANT_SORT_ORDER_MAX } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import { ParticipantSortOrderOutOfRangeException } from "./exceptions/participant-sort-order-out-of-range.exception";
import { Participant } from "./participant.domain";

describe("Participant.nextSortOrder", () => {
    it("starts at 0 in a household without participants", () => {
        expect.hasAssertions();

        expect(Participant.nextSortOrder(null)).toBe(0);
    });

    it("goes after the last participant", () => {
        expect.hasAssertions();

        expect(Participant.nextSortOrder(0)).toBe(1);
        expect(Participant.nextSortOrder(PARTICIPANT_SORT_ORDER_MAX - 1)).toBe(PARTICIPANT_SORT_ORDER_MAX);
    });

    it("refuses to go past the maximum", () => {
        expect.hasAssertions();

        expect(() => Participant.nextSortOrder(PARTICIPANT_SORT_ORDER_MAX)).toThrow(
            ParticipantSortOrderOutOfRangeException
        );
    });
});
