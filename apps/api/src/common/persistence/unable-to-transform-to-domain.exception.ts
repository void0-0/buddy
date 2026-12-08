/**
 * A persisted row cannot become a domain object: a required column is null or a JSON column does not match its
 * schema. It is a data-integrity bug, answered with a 500.
 */
export class UnableToTransformToDomainException extends Error {
    constructor(message = "Unable to transform the persisted row to its domain object", options?: ErrorOptions) {
        super(message, options);
        this.name = "UnableToTransformToDomainException";
    }
}
