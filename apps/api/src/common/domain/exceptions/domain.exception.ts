import { DomainErrorCode } from "@buddy/contracts";

/**
 * What kind of rule a {@link DomainException} enforces. The domain stays free of HTTP: the global exception filter
 * maps each kind to a status code.
 */
export const DomainErrorKind = {
    /** The operation conflicts with the current state (archived household, stale version...). HTTP 409. */
    Conflict: "conflict",
    /** The resource does not exist. HTTP 404. */
    NotFound: "notFound",
    /** The request is well-formed but breaks a business rule (amount not rounded...). HTTP 422. */
    RuleViolation: "ruleViolation"
} as const;

export type DomainErrorKind = (typeof DomainErrorKind)[keyof typeof DomainErrorKind];

/**
 * Base class of the errors raised by a domain rule. Each carries a stable {@link DomainErrorCode}, which the web app
 * localizes, and an English message for logs and debugging. Extend {@link NotFoundDomainException},
 * {@link ConflictDomainException} or {@link RuleViolationDomainException}.
 */
export abstract class DomainException extends Error {
    public abstract readonly kind: DomainErrorKind;

    constructor(
        public readonly code: DomainErrorCode,
        message: string
    ) {
        super(message);
        this.name = new.target.name;
    }
}

/** An operation that conflicts with the current state. */
export class ConflictDomainException extends DomainException {
    public readonly kind = DomainErrorKind.Conflict;
}

/** A resource that does not exist. The code defaults to `NOT_FOUND`. */
export class NotFoundDomainException extends DomainException {
    public readonly kind = DomainErrorKind.NotFound;

    constructor(code: DomainErrorCode = DomainErrorCode.NOT_FOUND, message = "The resource does not exist") {
        super(code, message);
    }
}

/** A well-formed request that breaks a business rule. */
export class RuleViolationDomainException extends DomainException {
    public readonly kind = DomainErrorKind.RuleViolation;
}
