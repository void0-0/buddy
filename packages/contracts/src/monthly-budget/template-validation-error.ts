import { type } from "arktype";

import { DomainErrorCode } from "../errors/domain-error-code.js";
import { centsSchema } from "../primitives/cents.js";
import { entityIdSchema } from "../primitives/entity-id.js";
import { amountRoundingSchema, roundingDirectionSchema } from "../value-objects/amount-rounding.js";
import { expenseKindSchema } from "./expense-kind.js";
import { occurrenceIndexSchema } from "./occurrence-index.js";

/** The amount an `AMOUNT_NOT_ROUNDED` error is about. */
export const amountTargetSchema = type({ "+": "delete", incomeId: entityIdSchema, kind: "'income'" })
    .or({ "+": "delete", expenseId: entityIdSchema, kind: "'fixedExpense'" })
    .or({ "+": "delete", expenseId: entityIdSchema, kind: "'variableExpense'" })
    .or({ "+": "delete", kind: "'share'", lineId: entityIdSchema, participantId: entityIdSchema })
    .or({
        "+": "delete",
        incomeId: entityIdSchema,
        kind: "'contribution'",
        lineId: entityIdSchema,
        occurrenceIndex: occurrenceIndexSchema
    });

export type AmountTarget = typeof amountTargetSchema.infer;

export const amountNotRoundedErrorSchema = type({
    "+": "delete",
    amountCents: "number.integer",
    code: type.unit(DomainErrorCode.AMOUNT_NOT_ROUNDED),
    direction: roundingDirectionSchema,
    rounding: amountRoundingSchema,
    suggestedCents: "number.integer",
    target: amountTargetSchema
});

export type AmountNotRoundedError = typeof amountNotRoundedErrorSchema.infer;

export const templateLineSharesMismatchErrorSchema = type({
    "+": "delete",
    actualCents: "number.integer",
    code: type.unit(DomainErrorCode.TEMPLATE_LINE_SHARES_MISMATCH),
    expectedCents: centsSchema,
    lineId: entityIdSchema
});

export const templateShareContributionsMismatchErrorSchema = type({
    "+": "delete",
    actualCents: "number.integer",
    code: type.unit(DomainErrorCode.TEMPLATE_SHARE_CONTRIBUTIONS_MISMATCH),
    expectedCents: "number.integer",
    lineId: entityIdSchema,
    participantId: entityIdSchema
});

export const templatePaycheckOverallocatedErrorSchema = type({
    "+": "delete",
    allocatedCents: "number.integer",
    code: type.unit(DomainErrorCode.TEMPLATE_PAYCHECK_OVERALLOCATED),
    incomeId: entityIdSchema,
    occurrenceIndex: occurrenceIndexSchema,
    paycheckCents: centsSchema
});

export const templateContributionNegativeErrorSchema = type({
    "+": "delete",
    amountCents: "number.integer < 0",
    code: type.unit(DomainErrorCode.TEMPLATE_CONTRIBUTION_NEGATIVE),
    incomeId: entityIdSchema,
    lineId: entityIdSchema,
    occurrenceIndex: occurrenceIndexSchema
});

export const templateMissingLineErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_MISSING_LINE),
    expenseId: entityIdSchema,
    expenseKind: expenseKindSchema
});

export const templateDuplicateLineErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_DUPLICATE_LINE),
    expenseId: entityIdSchema,
    expenseKind: expenseKindSchema,
    lineId: entityIdSchema
});

export const templateUnknownExpenseErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_EXPENSE),
    expenseId: entityIdSchema,
    expenseKind: expenseKindSchema,
    lineId: entityIdSchema
});

export const templateUnknownParticipantErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_PARTICIPANT),
    lineId: entityIdSchema,
    participantId: entityIdSchema
});

export const templateDuplicateShareErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_DUPLICATE_SHARE),
    lineId: entityIdSchema,
    participantId: entityIdSchema
});

export const templateUnknownIncomeErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_INCOME),
    incomeId: entityIdSchema,
    lineId: entityIdSchema
});

export const templateUnknownOccurrenceErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_OCCURRENCE),
    incomeId: entityIdSchema,
    lineId: entityIdSchema,
    occurrenceIndex: occurrenceIndexSchema
});

export const templateDuplicateContributionErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_DUPLICATE_CONTRIBUTION),
    incomeId: entityIdSchema,
    lineId: entityIdSchema,
    occurrenceIndex: occurrenceIndexSchema
});

export const templateUnknownIncomeParticipantErrorSchema = type({
    "+": "delete",
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_INCOME_PARTICIPANT),
    incomeId: entityIdSchema,
    participantId: entityIdSchema
});

export const templateUnknownExpenseAccountErrorSchema = type({
    "+": "delete",
    accountId: entityIdSchema,
    code: type.unit(DomainErrorCode.TEMPLATE_UNKNOWN_EXPENSE_ACCOUNT),
    expenseId: entityIdSchema,
    expenseKind: expenseKindSchema
});

/**
 * One template validation error, as produced by `@buddy/budget-core` `validateTemplate`. Each error carries a `code`
 * and the ids and amounts the web app needs to localize its message and point at the faulty cell. A template is valid
 * when its list of errors is empty.
 */
export const templateValidationErrorSchema = amountNotRoundedErrorSchema
    .or(templateLineSharesMismatchErrorSchema)
    .or(templateShareContributionsMismatchErrorSchema)
    .or(templatePaycheckOverallocatedErrorSchema)
    .or(templateContributionNegativeErrorSchema)
    .or(templateMissingLineErrorSchema)
    .or(templateDuplicateLineErrorSchema)
    .or(templateUnknownExpenseErrorSchema)
    .or(templateUnknownParticipantErrorSchema)
    .or(templateDuplicateShareErrorSchema)
    .or(templateUnknownIncomeErrorSchema)
    .or(templateUnknownOccurrenceErrorSchema)
    .or(templateDuplicateContributionErrorSchema)
    .or(templateUnknownIncomeParticipantErrorSchema)
    .or(templateUnknownExpenseAccountErrorSchema);

export type TemplateValidationError = typeof templateValidationErrorSchema.infer;

export type TemplateValidationErrorCode = TemplateValidationError["code"];
