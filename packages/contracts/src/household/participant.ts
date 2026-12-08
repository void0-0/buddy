import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";

const sortOrderSchema = type("0 <= number.integer <= 1000000");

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
