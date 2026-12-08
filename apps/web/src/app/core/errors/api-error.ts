import { HttpErrorResponse } from "@angular/common/http";
import {
    accountInUseResponseSchema,
    amountNotRoundedResponseSchema,
    domainErrorResponseSchema,
    templateInvalidResponseSchema,
    templateUpdateInvalidResponseSchema,
    templateVersionConflictResponseSchema,
    validationErrorResponseSchema
} from "@buddy/contracts";
import type {
    AccountInUseResponse,
    AmountNotRoundedResponse,
    DomainErrorResponse,
    TemplateInvalidResponse,
    TemplateUpdateInvalidResponse,
    TemplateVersionConflictResponse,
    ValidationErrorResponse
} from "@buddy/contracts";
import { type } from "arktype";

/** HTTP status of a request that never reached the API (offline, refused connection). */
const NO_RESPONSE_STATUS = 0;

/** First HTTP status of a server failure: the API is broken or unavailable rather than refusing the request. */
const SERVER_ERROR_STATUS = 500;

/**
 * A failed API call, narrowed from `HttpErrorResponse.error` with the contracts schemas (never cast): the generated
 * client only types success bodies. The detailed bodies come first, so their details are kept.
 */
export type ApiError =
    | { readonly body: AccountInUseResponse; readonly kind: "accountInUse" }
    | { readonly body: AmountNotRoundedResponse; readonly kind: "amountNotRounded" }
    | { readonly body: DomainErrorResponse; readonly kind: "domain"; readonly status: number }
    | { readonly body: TemplateInvalidResponse; readonly kind: "templateInvalid" }
    | { readonly body: TemplateUpdateInvalidResponse; readonly kind: "templateUpdateInvalid" }
    | { readonly body: TemplateVersionConflictResponse; readonly kind: "templateVersionConflict" }
    | { readonly body: ValidationErrorResponse; readonly kind: "validation" }
    | { readonly kind: "network" }
    | { readonly kind: "unknown"; readonly status: number | null };

/** The Transloco key of the message to show for an API error (`errors.domain.<CODE>` for a domain rule). */
export function apiErrorMessageKey(error: ApiError): string {
    switch (error.kind) {
        case "accountInUse":
        case "amountNotRounded":
        case "domain":
        case "templateInvalid":
        case "templateUpdateInvalid":
        case "templateVersionConflict": {
            return `errors.domain.${error.body.code}`;
        }
        case "network": {
            return "errors.network";
        }
        case "unknown": {
            return "errors.unknown";
        }
        case "validation": {
            return "errors.validation";
        }
    }
}

/** Whether the API could not answer at all (offline, or a server failure), as opposed to refusing the request. */
export function isApiUnavailable(error: ApiError): boolean {
    return error.kind === "network" || (error.kind === "unknown" && (error.status ?? 0) >= SERVER_ERROR_STATUS);
}

/** Narrows whatever an API call rejected with. The most specific body schema wins. */
export function toApiError(error: unknown): ApiError {
    if (!(error instanceof HttpErrorResponse)) {
        return { kind: "unknown", status: null };
    }
    if (error.status === NO_RESPONSE_STATUS) {
        return { kind: "network" };
    }

    const body: unknown = error.error;
    const accountInUse = accountInUseResponseSchema(body);
    if (!(accountInUse instanceof type.errors)) {
        return { body: accountInUse, kind: "accountInUse" };
    }
    const amountNotRounded = amountNotRoundedResponseSchema(body);
    if (!(amountNotRounded instanceof type.errors)) {
        return { body: amountNotRounded, kind: "amountNotRounded" };
    }
    const templateInvalid = templateInvalidResponseSchema(body);
    if (!(templateInvalid instanceof type.errors)) {
        return { body: templateInvalid, kind: "templateInvalid" };
    }
    const templateUpdateInvalid = templateUpdateInvalidResponseSchema(body);
    if (!(templateUpdateInvalid instanceof type.errors)) {
        return { body: templateUpdateInvalid, kind: "templateUpdateInvalid" };
    }
    const templateVersionConflict = templateVersionConflictResponseSchema(body);
    if (!(templateVersionConflict instanceof type.errors)) {
        return { body: templateVersionConflict, kind: "templateVersionConflict" };
    }
    const validation = validationErrorResponseSchema(body);
    if (!(validation instanceof type.errors)) {
        return { body: validation, kind: "validation" };
    }
    const domain = domainErrorResponseSchema(body);
    if (!(domain instanceof type.errors)) {
        return { body: domain, kind: "domain", status: error.status };
    }
    return { kind: "unknown", status: error.status };
}
