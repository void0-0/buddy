import { DomainErrorCode } from "@buddy/contracts";
import type { TemplateVersionConflictResponse } from "@buddy/contracts";

import { ConflictDomainException } from "../../../../../common/domain/exceptions/domain.exception";

/** A template change sent with a stale `version`: the template changed since it was read. The body names the current one. */
export class TemplateVersionConflictException extends ConflictDomainException {
    constructor(public readonly currentVersion: number) {
        super(
            DomainErrorCode.TEMPLATE_VERSION_CONFLICT,
            `The template changed since it was read (current version ${String(currentVersion)}): reload it`
        );
    }

    public override toResponse(): TemplateVersionConflictResponse {
        return {
            code: DomainErrorCode.TEMPLATE_VERSION_CONFLICT,
            currentVersion: this.currentVersion,
            message: this.message
        };
    }
}
