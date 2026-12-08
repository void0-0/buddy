import { type } from "arktype";

import { DomainErrorCode } from "../errors/domain-error-code.js";
import { expenseKindSchema } from "../monthly-budget/expense-kind.js";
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

/** An expense that still transfers money to an account, listed in the `ACCOUNT_IN_USE` error body. */
export const accountUsageSchema = type({
    "+": "delete",
    id: entityIdSchema,
    kind: expenseKindSchema,
    name: nameSchema
});

export type AccountUsage = typeof accountUsageSchema.infer;

/**
 * Body of the 409 `ACCOUNT_IN_USE` answered by `DELETE /api/households/:householdId/accounts/:id` while expenses
 * still use the account as their destination: the expenses to move to another account (or delete) first.
 */
export const accountInUseResponseSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.ACCOUNT_IN_USE),
    expenses: accountUsageSchema.array().atLeastLength(1),
    message: "string"
});

export type AccountInUseResponse = typeof accountInUseResponseSchema.infer;
