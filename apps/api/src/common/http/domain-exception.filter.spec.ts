import type { ArgumentsHost } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import {
    ConflictDomainException,
    NotFoundDomainException,
    RuleViolationDomainException
} from "../domain/exceptions/domain.exception";
import type { DomainException } from "../domain/exceptions/domain.exception";

/** A rule violation whose body carries a detail. */
class DetailedRuleViolation extends RuleViolationDomainException {
    constructor() {
        super("AMOUNT_NOT_ROUNDED", "Amount must be a multiple of 500");
    }

    public override toResponse(): { code: "AMOUNT_NOT_ROUNDED"; message: string; suggestedCents: number } {
        return { code: "AMOUNT_NOT_ROUNDED", message: this.message, suggestedCents: 500 };
    }
}
import { DomainExceptionFilter } from "./domain-exception.filter";

function respond(exception: DomainException): { body: unknown; status: number | undefined } {
    const json = vi.fn<(body: unknown) => void>();
    const status = vi.fn<(code: number) => { json: typeof json }>(() => ({ json }));
    const host = {
        switchToHttp: () => ({ getResponse: () => ({ status }) })
    } as unknown as ArgumentsHost;

    new DomainExceptionFilter().catch(exception, host);

    return { body: json.mock.calls[0]?.[0], status: status.mock.calls[0]?.[0] };
}

describe("DomainExceptionFilter", () => {
    it("answers 404 to a missing resource", () => {
        expect.hasAssertions();
        expect(respond(new NotFoundDomainException("NOT_FOUND", "Household 1 does not exist"))).toStrictEqual({
            body: { code: "NOT_FOUND", message: "Household 1 does not exist" },
            status: 404
        });
    });

    it("answers 409 to a conflict", () => {
        expect.hasAssertions();
        expect(
            respond(new ConflictDomainException("LAST_ACTIVE_HOUSEHOLD", "At least one household must stay active"))
        ).toStrictEqual({
            body: { code: "LAST_ACTIVE_HOUSEHOLD", message: "At least one household must stay active" },
            status: 409
        });
    });

    it("answers 422 to a business rule violation", () => {
        expect.hasAssertions();
        expect(
            respond(new RuleViolationDomainException("AMOUNT_NOT_ROUNDED", "Amount must be a multiple of 500"))
        ).toStrictEqual({
            body: { code: "AMOUNT_NOT_ROUNDED", message: "Amount must be a multiple of 500" },
            status: 422
        });
    });

    it("answers the body of the exception, with its details", () => {
        expect.hasAssertions();
        expect(respond(new DetailedRuleViolation())).toStrictEqual({
            body: { code: "AMOUNT_NOT_ROUNDED", message: "Amount must be a multiple of 500", suggestedCents: 500 },
            status: 422
        });
    });
});
