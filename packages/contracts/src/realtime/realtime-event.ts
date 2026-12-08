import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";

/** The entities whose changes are pushed over WebSockets. */
export const REALTIME_ENTITIES = [
    "household",
    "setting",
    "participant",
    "account",
    "income",
    "fixedExpense",
    "variableExpense",
    "template",
    "budgetMonth",
    "budgetMonthLine"
] as const;

export const realtimeEntitySchema = type.enumerated(...REALTIME_ENTITIES);

export type RealtimeEntity = typeof realtimeEntitySchema.infer;

export const REALTIME_ACTIONS = ["created", "updated", "deleted"] as const;

export const realtimeActionSchema = type.enumerated(...REALTIME_ACTIONS);

export type RealtimeAction = typeof realtimeActionSchema.infer;

/**
 * A socket.io connection id, as a client sends it in {@link REALTIME_ORIGIN_HEADER} so the events its requests cause
 * carry it back (socket.io ids are 20 URL-safe base64 characters; the bound leaves room for other engines).
 */
export const realtimeSocketIdSchema = type(/^[\w-]{1,64}$/);

/**
 * HTTP request header carrying the socket.io id of the tab making the request. Optional: the API copies a valid value
 * into `originSocketId` of the realtime events the request causes.
 */
export const REALTIME_ORIGIN_HEADER = "x-buddy-socket-id";

/**
 * Payload of a WebSocket event, published after the change is committed. `householdId` is set for household-scoped
 * entities (published to the `household:<id>` room); `version` is set for versioned entities (the template). The
 * client reloads the resource; the payload never carries the resource itself. `originSocketId` is the socket of the tab
 * whose request caused the change (from {@link REALTIME_ORIGIN_HEADER}), so that tab can tell its own changes apart.
 */
export const realtimeEventSchema = type({
    "+": "delete",
    action: realtimeActionSchema,
    entity: realtimeEntitySchema,
    "householdId?": entityIdSchema,
    id: "string > 0",
    "originSocketId?": realtimeSocketIdSchema,
    "version?": "0 <= number.integer <= 9007199254740991"
});

export type RealtimeEvent = typeof realtimeEventSchema.infer;
