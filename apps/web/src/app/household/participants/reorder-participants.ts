import type { Participant } from "@buddy/contracts";

/**
 * The sort orders to save to move a participant one place (`-1` up, `1` down) in a list sorted by sort order: the two
 * orders swapped when every order is distinct; otherwise every participant renumbered by position (0, 1, 2...), so no
 * two keep the same order. Only the changed orders are returned, by participant id; nothing when the move is
 * impossible (first up, last down).
 */
export function reorderedSortOrders(
    sorted: readonly Pick<Participant, "id" | "sortOrder">[],
    participantId: string,
    offset: -1 | 1
): Map<string, number> {
    const index = sorted.findIndex((candidate) => candidate.id === participantId);
    const participant = sorted[index];
    const neighbour = sorted[index + offset];
    if (participant === undefined || neighbour === undefined) {
        return new Map();
    }
    const distinct = new Set(sorted.map((candidate) => candidate.sortOrder)).size === sorted.length;
    if (distinct) {
        return new Map([
            [participant.id, neighbour.sortOrder],
            [neighbour.id, participant.sortOrder]
        ]);
    }
    const reordered = [...sorted];
    reordered[index] = neighbour;
    reordered[index + offset] = participant;
    return new Map(
        reordered.flatMap((candidate, position): [string, number][] =>
            candidate.sortOrder === position ? [] : [[candidate.id, position]]
        )
    );
}
