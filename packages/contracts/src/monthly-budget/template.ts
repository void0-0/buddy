import { type } from "arktype";

import { DomainErrorCode } from "../errors/domain-error-code.js";
import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { expenseKindSchema } from "./expense-kind.js";
import { occurrenceIndexSchema } from "./occurrence-index.js";
import {
    templateDuplicateContributionErrorSchema,
    templateDuplicateShareErrorSchema,
    templateUnknownIncomeErrorSchema,
    templateUnknownOccurrenceErrorSchema,
    templateUnknownParticipantErrorSchema,
    templateValidationErrorSchema
} from "./template-validation-error.js";

/** The part of an expense a participant pays. */
export const templateShareSchema = type({
    "+": "delete",
    amountCents: centsSchema,
    participantId: entityIdSchema
});

export type TemplateShare = typeof templateShareSchema.infer;

/** The amount taken from one paycheck occurrence of an income to pay a line. */
export const templateContributionSchema = type({
    "+": "delete",
    amountCents: centsSchema,
    incomeId: entityIdSchema,
    occurrenceIndex: occurrenceIndexSchema
});

export type TemplateContribution = typeof templateContributionSchema.infer;

/** The amounts of a template line: the participants' shares and the paycheck contributions that fund them. */
export const templateLineAmountsSchema = type({
    "+": "delete",
    contributions: templateContributionSchema.array(),
    id: entityIdSchema,
    shares: templateShareSchema.array()
});

export type TemplateLineAmounts = typeof templateLineAmountsSchema.infer;

/** A template line: one expense, with its shares and contributions. Lines follow the expenses (one per expense). */
export const templateLineSchema = templateLineAmountsSchema.merge({
    "+": "delete",
    expenseId: entityIdSchema,
    expenseKind: expenseKindSchema
});

export type TemplateLine = typeof templateLineSchema.infer;

/** Optimistic-lock version of a template. */
export const templateVersionSchema = type("0 <= number.integer <= 9007199254740991");

/**
 * `GET` and `PUT /api/households/:householdId/monthly-budget/template` response. Lines are in template order. The
 * template is valid when `validation` is empty.
 */
export const templateResponseSchema = type({
    "+": "delete",
    householdId: entityIdSchema,
    lines: templateLineSchema.array(),
    validation: templateValidationErrorSchema.array(),
    version: templateVersionSchema
});

export type TemplateResponse = typeof templateResponseSchema.infer;

/**
 * `PUT /api/households/:householdId/monthly-budget/template` body. Each listed line has its shares and contributions
 * replaced; lines not listed are unchanged. `version` is the version that was read: a stale version is refused with
 * `TEMPLATE_VERSION_CONFLICT`. An invalid template can be saved: it only blocks the budget month generation.
 */
export const updateTemplateRequestSchema = type({
    "+": "delete",
    lines: templateLineAmountsSchema.array(),
    version: templateVersionSchema
});

export type UpdateTemplateRequest = typeof updateTemplateRequestSchema.infer;

/** Body of the `TEMPLATE_VERSION_CONFLICT` error response, with the version to reload. */
export const templateVersionConflictResponseSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_VERSION_CONFLICT),
    currentVersion: templateVersionSchema,
    message: "string"
});

export type TemplateVersionConflictResponse = typeof templateVersionConflictResponseSchema.infer;

/** What makes a template update refer to something the template does not have, or list it twice. */
export const templateUpdateErrorSchema = templateUnknownParticipantErrorSchema
    .or(templateDuplicateShareErrorSchema)
    .or(templateUnknownIncomeErrorSchema)
    .or(templateUnknownOccurrenceErrorSchema)
    .or(templateDuplicateContributionErrorSchema);

export type TemplateUpdateError = typeof templateUpdateErrorSchema.infer;

/**
 * Body of the 422 `TEMPLATE_UPDATE_INVALID`: the `PUT /template` lines that are not lines of the template
 * (`unknownLineIds`) or are listed twice (`duplicateLineIds`), and the shares and contributions of the listed lines
 * that refer to a participant, an income or a paycheck occurrence the household does not plan, or repeat one. Nothing
 * is saved.
 */
export const templateUpdateInvalidResponseSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UPDATE_INVALID),
    duplicateLineIds: entityIdSchema.array(),
    errors: templateUpdateErrorSchema.array(),
    message: "string",
    unknownLineIds: entityIdSchema.array()
});

export type TemplateUpdateInvalidResponse = typeof templateUpdateInvalidResponseSchema.infer;

/**
 * Body of the 409 `TEMPLATE_INVALID` answered by the generation of a budget month while the template is invalid: the
 * validation errors to fix first.
 */
export const templateInvalidResponseSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_INVALID),
    errors: templateValidationErrorSchema.array(),
    message: "string"
});

export type TemplateInvalidResponse = typeof templateInvalidResponseSchema.infer;
