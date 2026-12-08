import { DomainErrorCode } from "@buddy/contracts";
import type { TemplateInvalidResponse, TemplateValidationError } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/**
 * The template is invalid, so no budget month can be generated from it (409, the state of the template is in the
 * way). The body lists the validation errors to fix.
 */
export class TemplateInvalidException extends ConflictDomainException {
    constructor(public readonly errors: readonly TemplateValidationError[]) {
        super(
            DomainErrorCode.TEMPLATE_INVALID,
            `The template is invalid (${String(errors.length)} errors): fix it to generate the budget month`
        );
    }

    public override toResponse(): TemplateInvalidResponse {
        return { code: DomainErrorCode.TEMPLATE_INVALID, errors: [...this.errors], message: this.message };
    }
}
