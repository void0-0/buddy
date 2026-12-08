import type { EntityId } from "@buddy/contracts";
import { PARTICIPANT_SORT_ORDER_MAX } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";

import { ParticipantSortOrderOutOfRangeException } from "./exceptions/participant-sort-order-out-of-range.exception";

/**
 * A person of a household who pays a share of the expenses. Participants are listed by `sortOrder`, and their names
 * are unique within the household (case-insensitive).
 */
export class Participant {
    public householdId!: EntityId;
    public id!: EntityId;
    public name!: string;
    public sortOrder!: number;

    /**
     * The `sortOrder` that puts a new participant last, after `lastSortOrder` (`null`: the household has none).
     * Throws {@link ParticipantSortOrderOutOfRangeException} past {@link PARTICIPANT_SORT_ORDER_MAX}.
     */
    public static nextSortOrder(lastSortOrder: number | null): number {
        const next = isDefined(lastSortOrder) ? lastSortOrder + 1 : 0;
        if (next > PARTICIPANT_SORT_ORDER_MAX) {
            throw new ParticipantSortOrderOutOfRangeException();
        }
        return next;
    }
}
