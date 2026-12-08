import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";

/** Highest `sortOrder` of a participant. */
export const PARTICIPANT_SORT_ORDER_MAX = 1_000_000;

const sortOrderSchema = type("number.integer").atLeast(0).atMost(PARTICIPANT_SORT_ORDER_MAX);

/** A person of a household who pays a share of the expenses. */
export const participantSchema = type({
    "+": "delete",
    householdId: entityIdSchema,
    id: entityIdSchema,
    name: nameSchema,
    sortOrder: sortOrderSchema
});

export type Participant = typeof participantSchema.infer;

/** `POST /api/households/:householdId/participants` body. Without `sortOrder`, the participant goes last. */
export const createParticipantRequestSchema = type({
    "+": "delete",
    name: nameSchema,
    "sortOrder?": sortOrderSchema
});

export type CreateParticipantRequest = typeof createParticipantRequestSchema.infer;

/** `PATCH /api/households/:householdId/participants/:id` body: only the given fields change. */
export const updateParticipantRequestSchema = type({
    "+": "delete",
    "name?": nameSchema,
    "sortOrder?": sortOrderSchema
});

export type UpdateParticipantRequest = typeof updateParticipantRequestSchema.infer;
