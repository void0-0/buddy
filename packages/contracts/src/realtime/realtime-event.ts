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
 * Payload of a WebSocket event, published after the change is committed. `householdId` is set for household-scoped
 * entities (published to the `household:<id>` room); `version` is set for versioned entities (the template). The
 * client reloads the resource; the payload never carries the resource itself.
 */
export const realtimeEventSchema = type({
    "+": "delete",
    action: realtimeActionSchema,
    entity: realtimeEntitySchema,
    "householdId?": entityIdSchema,
    id: "string > 0",
    "version?": "0 <= number.integer <= 9007199254740991"
});

export type RealtimeEvent = typeof realtimeEventSchema.infer;
