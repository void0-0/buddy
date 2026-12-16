import { inject, Service } from "@angular/core";
import { TranslocoService } from "@jsverse/transloco";
import { toast } from "@spartan-ng/brain/sonner";

import { apiErrorMessageKey, toApiError } from "../errors/api-error";
import type { ApiError } from "../errors/api-error";

/** How long a confirmation toast stays, in milliseconds: they only acknowledge what the user just did. */
const SUCCESS_TOAST_DURATION_MS = 2500;

/** Discreet toasts: short confirmations and the API errors that have no field to sit next to. */
@Service()
export class Notifier {
    private readonly transloco = inject(TranslocoService);

    /** Toasts the message of a failed API call (whatever it rejected with); returns the narrowed error. */
    public error(error: unknown): ApiError {
        const apiError = toApiError(error);
        this.errorKey(apiErrorMessageKey(apiError));
        return apiError;
    }

    /** Toasts an error message by Transloco key. */
    public errorKey(key: string, params?: Readonly<Record<string, number | string>>): void {
        toast.error(this.transloco.translate(key, params));
    }

    /** Toasts a piece of information by Transloco key (the info blue). */
    public info(key: string, params?: Readonly<Record<string, number | string>>): void {
        toast.info(this.transloco.translate(key, params));
    }

    /** Toasts a short confirmation by Transloco key. */
    public success(key: string, params?: Readonly<Record<string, number | string>>): void {
        toast.success(this.transloco.translate(key, params), { duration: SUCCESS_TOAST_DURATION_MS });
    }

    /** Toasts a warning by Transloco key: something worked, but needs attention. */
    public warning(key: string, params?: Readonly<Record<string, number | string>>): void {
        toast.warning(this.transloco.translate(key, params));
    }
}
