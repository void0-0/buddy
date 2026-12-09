import { isFieldTree, validateTree } from "@angular/forms/signals";
import type { ReadonlyFieldTree, SchemaPath, ValidationError } from "@angular/forms/signals";
import { type } from "arktype";
import type { ArkError, Type } from "arktype";

/** A signal-forms validation error produced by an ArkType schema, carrying what the UI needs to localize it. */
export interface ArkFieldError extends ValidationError.WithOptionalFieldTree {
    /** The ArkType error code (`required`, `minLength`, `pattern`, `divisor`...). */
    readonly code: string;
    readonly kind: "ark";
    /** Transloco key of the message (`validation.<key>`). */
    readonly messageKey: string;
    /** Values interpolated into the message (`limit` for bounds). */
    readonly params: Readonly<Record<string, number | string>>;
}

/** The Transloco key and parameters of an ArkType error; a `null` value reads as a missing one. */
export function arkErrorMessage(error: ArkError): Pick<ArkFieldError, "messageKey" | "params"> {
    // An empty value (a draft amount or choice left at `null`) is missing, whatever rule refused it.
    if (error.data === null) {
        return { messageKey: "validation.required", params: {} };
    }
    const rule: unknown = "rule" in error ? error.rule : undefined;
    const limit = typeof rule === "number" || typeof rule === "string" ? rule : undefined;
    switch (error.code) {
        case "after":
        case "before":
        case "discriminant":
        case "domain":
        case "notEqual":
        case "notEqualLength":
        case "predicate":
        case "proto":
        case "undeclared":
        case "union":
        case "unit": {
            return { messageKey: "validation.invalid", params: {} };
        }
        case "divisor": {
            return limit === 1
                ? { messageKey: "validation.integer", params: {} }
                : { messageKey: "validation.divisor", params: limit === undefined ? {} : { limit } };
        }
        case "exactLength":
        case "max":
        case "maxLength":
        case "min":
        case "minLength": {
            return { messageKey: `validation.${error.code}`, params: limit === undefined ? {} : { limit } };
        }
        case "pattern": {
            return isNonBlankKeyword(error.meta)
                ? { messageKey: "validation.required", params: {} }
                : { messageKey: "validation.pattern", params: {} };
        }
        case "required": {
            return { messageKey: "validation.required", params: {} };
        }
    }
}

/**
 * Validates a signal form with an ArkType schema (usually from `@buddy/contracts`, the same one the API applies):
 * `form(model, arkValidator(createHouseholdRequestSchema))`. Each ArkType error is attached to the field its path
 * points to (the root when the path does not lead to a field) as an {@link ArkFieldError}, whose message is translated
 * from its code.
 */
export function arkValidator<TModel>(schema: Type<TModel>): (path: SchemaPath<TModel>) => void {
    return (path) => {
        validateTree(path, (context) => {
            const result = schema(context.value());
            if (!(result instanceof type.errors)) {
                return null;
            }
            return result.issues.map((error) => toArkFieldError(error, fieldAt(context.fieldTree, error.path)));
        });
    };
}

/** Narrows a signal-forms error to an {@link ArkFieldError}. */
export function isArkFieldError(error: ValidationError): error is ArkFieldError {
    return error.kind === "ark";
}

/** The field a path leads to from the validated field, or `undefined` (the validated field itself) when it leads nowhere. */
function fieldAt(root: unknown, path: readonly PropertyKey[]): ReadonlyFieldTree<unknown> | undefined {
    if (!isFieldTree(root)) {
        return undefined;
    }
    let field = root;
    for (const key of path) {
        const child: unknown = Reflect.get(field, key);
        if (!isFieldTree(child)) {
            return field;
        }
        field = child;
    }
    return field;
}

function isNonBlankKeyword(meta: unknown): boolean {
    return typeof meta === "object" && meta !== null && "keyword" in meta && meta.keyword === "string.nonblank";
}

function toArkFieldError(error: ArkError, fieldTree: ReadonlyFieldTree<unknown> | undefined): ArkFieldError {
    return { code: error.code, fieldTree, kind: "ark", ...arkErrorMessage(error) };
}
