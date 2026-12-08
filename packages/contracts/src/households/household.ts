import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { isoDateTimeSchema } from "../primitives/iso-date-time.js";
import { nameSchema } from "../primitives/name.js";

/** A household: its own participants, accounts and budget. An archived household is read-only. */
export const householdSchema = type({
    "+": "delete",
    archivedAt: isoDateTimeSchema.or("null"),
    id: entityIdSchema,
    name: nameSchema
});

export type Household = typeof householdSchema.infer;

/** `POST /api/households` body. */
export const createHouseholdRequestSchema = type({
    "+": "delete",
    name: nameSchema
});

export type CreateHouseholdRequest = typeof createHouseholdRequestSchema.infer;

/** `PATCH /api/households/:id` body. */
export const updateHouseholdRequestSchema = type({
    "+": "delete",
    name: nameSchema
});

export type UpdateHouseholdRequest = typeof updateHouseholdRequestSchema.infer;

/** `GET /api/households/setup-status` response: the setup is required while no household exists. */
export const setupStatusResponseSchema = type({
    "+": "delete",
    setupRequired: "boolean"
});

export type SetupStatusResponse = typeof setupStatusResponseSchema.infer;
