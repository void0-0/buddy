import { type } from "arktype";

import { validationIssueSchema } from "../errors/validation-error-response.js";
import { entityIdSchema } from "../primitives/entity-id.js";

/**
 * socket.io message a client sends to follow a household. The connection then receives the events of that household
 * and leaves the room of the household it followed before. Every connection also receives the app-wide events
 * (households, app settings) without asking.
 */
export const REALTIME_JOIN_HOUSEHOLD_MESSAGE = "household:join";

/** socket.io message carrying a `RealtimeEvent` from the API to the clients. */
export const REALTIME_EVENT_MESSAGE = "realtime:event";

/** Payload of {@link REALTIME_JOIN_HOUSEHOLD_MESSAGE}. */
export const realtimeJoinHouseholdRequestSchema = type({ "+": "delete", householdId: entityIdSchema });

export type RealtimeJoinHouseholdRequest = typeof realtimeJoinHouseholdRequestSchema.infer;

/** Acknowledgement of {@link REALTIME_JOIN_HOUSEHOLD_MESSAGE}. */
export const realtimeJoinHouseholdResponseSchema = type({
    "+": "delete",
    householdId: entityIdSchema,
    joined: "true"
}).or({
    "+": "delete",
    issues: validationIssueSchema.array().atLeastLength(1),
    joined: "false"
});

export type RealtimeJoinHouseholdResponse = typeof realtimeJoinHouseholdResponseSchema.infer;
