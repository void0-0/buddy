import { describe, expect, it } from "vitest";

import { ConflictDomainException, DomainErrorKind, DomainException, NotFoundDomainException } from "./domain.exception";

class HouseholdArchivedException extends ConflictDomainException {
    constructor() {
        super("HOUSEHOLD_ARCHIVED", "The household is archived");
    }
}

describe("DomainException", () => {
    it("carries its code, kind and message, and the name of the concrete class", () => {
        expect.hasAssertions();

        const exception = new HouseholdArchivedException();

        expect(exception).toBeInstanceOf(DomainException);
        expect(exception).toMatchObject({
            code: "HOUSEHOLD_ARCHIVED",
            kind: DomainErrorKind.Conflict,
            message: "The household is archived",
            name: "HouseholdArchivedException"
        });
    });

    it("defaults a missing resource to the NOT_FOUND code", () => {
        expect.hasAssertions();
        expect(new NotFoundDomainException().code).toBe("NOT_FOUND");
        expect(new NotFoundDomainException(undefined, "Participant 1 does not exist").message).toBe(
            "Participant 1 does not exist"
        );
    });
});
