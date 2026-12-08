import { type } from "arktype";

import { entityIdSchema } from "../primitives/entity-id.js";
import { nameSchema } from "../primitives/name.js";

/** Maximum length of an account note. */
export const ACCOUNT_NOTE_MAX_LENGTH = 500;

const accountNoteSchema = type("string").atMostLength(ACCOUNT_NOTE_MAX_LENGTH).or("null");

/** A destination account: where the money of an expense is transferred. */
export const accountSchema = type({
    "+": "delete",
    householdId: entityIdSchema,
    id: entityIdSchema,
    name: nameSchema,
    note: accountNoteSchema
});

export type Account = typeof accountSchema.infer;

/** `POST /api/households/:householdId/accounts` body. */
export const createAccountRequestSchema = type({
    "+": "delete",
    name: nameSchema,
    "note?": accountNoteSchema
});

export type CreateAccountRequest = typeof createAccountRequestSchema.infer;

/** `PATCH /api/households/:householdId/accounts/:id` body: only the given fields change. */
export const updateAccountRequestSchema = type({
    "+": "delete",
    "name?": nameSchema,
    "note?": accountNoteSchema
});

export type UpdateAccountRequest = typeof updateAccountRequestSchema.infer;
