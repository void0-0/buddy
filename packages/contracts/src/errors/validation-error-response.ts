import { type } from "arktype";

/** `code` of a {@link ValidationErrorResponse}: the request did not match its schema. */
export const VALIDATION_FAILED = "VALIDATION_FAILED";

/**
 * One problem found while validating a request against its ArkType schema. `path` locates the value (`[]` for the
 * root, `["lines", 0, "amountCents"]` for a nested value), `code` is the ArkType error kind (`required`, `domain`,
 * `pattern`, `minLength`, `predicate`...) and `message` is the English description, for logs and debugging only.
 */
export const validationIssueSchema = type({
    "+": "delete",
    code: "string > 0",
    message: "string",
    path: "(string | number)[]"
});

export type ValidationIssue = typeof validationIssueSchema.infer;

/** Body of a 422 response to a request (body, query or route params) that does not match its schema. */
export const validationErrorResponseSchema = type({
    "+": "delete",
    code: type.unit(VALIDATION_FAILED),
    issues: validationIssueSchema.array().atLeastLength(1),
    message: "string"
});

export type ValidationErrorResponse = typeof validationErrorResponseSchema.infer;
