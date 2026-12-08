import { type } from "arktype";

import { DomainErrorCode } from "../errors/domain-error-code.js";
import { amountRoundingSchema, roundingDirectionSchema } from "../value-objects/amount-rounding.js";

/**
 * Body of the 422 `AMOUNT_NOT_ROUNDED` answered by a write of an income or an expense whose `amountCents` is not a
 * multiple of the monthly budget's effective rounding step. `suggestedCents` is the closest conforming amount in the
 * amount's direction (`floor` for an income, `ceil` for an expense), for the web app to propose.
 */
export const amountNotRoundedResponseSchema = type({
    "+": "delete",
    amountCents: "number.integer",
    code: type.unit(DomainErrorCode.AMOUNT_NOT_ROUNDED),
    direction: roundingDirectionSchema,
    message: "string",
    rounding: amountRoundingSchema,
    suggestedCents: "number.integer"
});

export type AmountNotRoundedResponse = typeof amountNotRoundedResponseSchema.infer;
