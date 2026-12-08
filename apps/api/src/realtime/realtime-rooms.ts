import type { EntityId, RealtimeEvent } from "@buddy/contracts";
import { isPropertyDefined } from "@recursyve/nice-ts-utils";

/** Room every connection joins: app-wide events (households, app and module settings). */
export const APP_ROOM = "app";

const HOUSEHOLD_ROOM_PREFIX = "household:";

/** Room of the connections following a household. */
export function householdRoom(householdId: EntityId): string {
    return `${HOUSEHOLD_ROOM_PREFIX}${householdId}`;
}

export function isHouseholdRoom(room: string): boolean {
    return room.startsWith(HOUSEHOLD_ROOM_PREFIX);
}

/** The room an event is published to: its household's room, or the app room for app-wide entities. */
export function roomOf(event: RealtimeEvent): string {
    return isPropertyDefined(event, "householdId") ? householdRoom(event.householdId) : APP_ROOM;
}
