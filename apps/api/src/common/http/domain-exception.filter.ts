import type { DomainErrorResponse } from "@buddy/contracts";
import { Catch, HttpStatus } from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";

import { DomainErrorKind, DomainException } from "../domain/exceptions/domain.exception";

/** The part of the platform (Express) response the filter uses. */
interface JsonResponse {
    status: (status: number) => { json: (body: unknown) => unknown };
}

/** HTTP status of each {@link DomainErrorKind}. */
export const DOMAIN_ERROR_STATUS: Record<DomainErrorKind, HttpStatus> = {
    [DomainErrorKind.Conflict]: HttpStatus.CONFLICT,
    [DomainErrorKind.NotFound]: HttpStatus.NOT_FOUND,
    [DomainErrorKind.RuleViolation]: HttpStatus.UNPROCESSABLE_ENTITY
};

/**
 * Global filter answering a {@link DomainException} with the status of its kind and a `DomainErrorResponse` body.
 * Every other error keeps the default NestJS handling.
 */
@Catch(DomainException)
export class DomainExceptionFilter implements ExceptionFilter<DomainException> {
    public catch(exception: DomainException, host: ArgumentsHost): void {
        const response = host.switchToHttp().getResponse<JsonResponse>();
        const body: DomainErrorResponse = { code: exception.code, message: exception.message };
        response.status(DOMAIN_ERROR_STATUS[exception.kind]).json(body);
    }
}
