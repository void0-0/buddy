import { HttpErrorResponse } from "@angular/common/http";
import { describe, expect, it } from "vitest";

import { apiErrorMessageKey, isApiUnavailable, toApiError } from "./api-error";

function httpError(status: number, error: unknown): HttpErrorResponse {
    return new HttpErrorResponse({ error, status });
}

describe("toApiError", () => {
    it("narrows a domain error body", () => {
        expect.hasAssertions();

        const error = toApiError(httpError(409, { code: "NAME_ALREADY_USED", message: "taken", extra: true }));

        expect(error).toStrictEqual({
            body: { code: "NAME_ALREADY_USED", message: "taken" },
            kind: "domain",
            status: 409
        });
        expect(apiErrorMessageKey(error)).toBe("errors.domain.NAME_ALREADY_USED");
    });

    it("narrows the detailed AMOUNT_NOT_ROUNDED body before the generic domain body", () => {
        expect.hasAssertions();

        const body = {
            amountCents: 1234,
            code: "AMOUNT_NOT_ROUNDED",
            direction: "ceil",
            message: "not rounded",
            rounding: "dollar",
            suggestedCents: 1300
        };
        const error = toApiError(httpError(422, body));

        expect(error).toStrictEqual({ body, kind: "amountNotRounded" });
        expect(apiErrorMessageKey(error)).toBe("errors.domain.AMOUNT_NOT_ROUNDED");
    });

    it("narrows a validation error body", () => {
        expect.hasAssertions();

        const body = {
            code: "VALIDATION_FAILED",
            issues: [{ code: "required", message: "name must be a string", path: ["name"] }],
            message: "invalid"
        };

        expect(toApiError(httpError(422, body))).toStrictEqual({ body, kind: "validation" });
    });

    it("keeps the details of the other detailed bodies", () => {
        expect.hasAssertions();

        const conflict = { code: "TEMPLATE_VERSION_CONFLICT", currentVersion: 7, message: "stale" };
        const inUse = {
            code: "ACCOUNT_IN_USE",
            expenses: [{ id: "0193f5a0-0000-7000-8000-000000000009", kind: "fixed", name: "Rent" }],
            message: "in use"
        };

        expect(toApiError(httpError(409, conflict))).toStrictEqual({ body: conflict, kind: "templateVersionConflict" });
        expect(toApiError(httpError(409, inUse)).kind).toBe("accountInUse");
        expect(toApiError(httpError(409, { code: "TEMPLATE_INVALID", errors: [], message: "invalid" })).kind).toBe(
            "templateInvalid"
        );
    });

    it("recognizes a network failure", () => {
        expect.hasAssertions();

        const error = toApiError(httpError(0, null));

        expect(error).toStrictEqual({ kind: "network" });
        expect(apiErrorMessageKey(error)).toBe("errors.network");
        expect(isApiUnavailable(error)).toBe(true);
    });

    it("treats an unexpected body as unknown, and a server failure as unavailable", () => {
        expect.hasAssertions();
        expect(toApiError(httpError(500, "<html>"))).toStrictEqual({ kind: "unknown", status: 500 });
        expect(isApiUnavailable(toApiError(httpError(502, null)))).toBe(true);
        expect(toApiError(httpError(409, { code: "SOMETHING_NEW", message: "?" }))).toStrictEqual({
            kind: "unknown",
            status: 409
        });
        expect(isApiUnavailable(toApiError(httpError(409, null)))).toBe(false);
    });

    it("treats anything else as unknown", () => {
        expect.hasAssertions();
        expect(toApiError(new Error("boom"))).toStrictEqual({ kind: "unknown", status: null });
        expect(apiErrorMessageKey({ kind: "unknown", status: 500 })).toBe("errors.unknown");
    });
});
