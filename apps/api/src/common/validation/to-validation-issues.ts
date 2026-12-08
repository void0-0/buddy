import type { ValidationErrorResponse, ValidationIssue } from "@buddy/contracts";
import { isDefined } from "@recursyve/nice-ts-utils";
import type { type } from "arktype";

export type ValidationIssues = ValidationErrorResponse["issues"];

/** Converts ArkType errors (never empty) to the `issues` of a validation error response. */
export function toValidationIssues(errors: type.errors): ValidationIssues {
    const [first, ...rest] = errors.issues.map((error): ValidationIssue => ({
        code: error.code,
        message: error.message,
        path: error.path.map((key) => (typeof key === "number" ? key : String(key)))
    }));
    if (!isDefined(first)) {
        throw new Error("ArkType reported a failure without any issue");
    }

    return [first, ...rest];
}
