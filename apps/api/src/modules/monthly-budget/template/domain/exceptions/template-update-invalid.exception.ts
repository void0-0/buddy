import { DomainErrorCode } from "@buddy/contracts";
import type { TemplateUpdateInvalidResponse } from "@buddy/contracts";

import { RuleViolationDomainException } from "../../../../../common/domain/exceptions/domain.exception";
import type { TemplateUpdateCheck } from "../check-template-update";

/**
 * A template update refers to lines, participants, incomes or paycheck occurrences the template does not have, or
 * repeats one. The body lists them; nothing is saved.
 */
export class TemplateUpdateInvalidException extends RuleViolationDomainException {
    constructor(public readonly check: TemplateUpdateCheck) {
        super(
            DomainErrorCode.TEMPLATE_UPDATE_INVALID,
            "The template update refers to lines, participants, incomes or paychecks the template does not have"
        );
    }

    public override toResponse(): TemplateUpdateInvalidResponse {
        return {
            code: DomainErrorCode.TEMPLATE_UPDATE_INVALID,
            duplicateLineIds: this.check.duplicateLineIds,
            errors: this.check.errors,
            message: this.message,
            unknownLineIds: this.check.unknownLineIds
        };
    }
}
