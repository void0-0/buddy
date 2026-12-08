import { describe, expect, it } from "vitest";

import { assertAmountRounded } from "./assert-amount-rounded";
import { AmountNotRoundedException } from "./exceptions/amount-not-rounded.exception";

describe("assertAmountRounded", () => {
    it.each([
        { amount: 1234, rounding: "exact" as const },
        { amount: 1500, rounding: "multipleOf5" as const },
        { amount: 0, rounding: "evenDollar" as const }
    ])("accepts $amount with $rounding", ({ amount, rounding }) => {
        expect.hasAssertions();
        expect(() => {
            assertAmountRounded(amount, rounding, "floor");
        }).not.toThrow();
    });

    it("refuses an amount off the step, suggesting it rounded down for floor", () => {
        expect.hasAssertions();

        const error: unknown = (() => {
            try {
                assertAmountRounded(1234, "multipleOf5", "floor");
                return undefined;
            } catch (caught) {
                return caught;
            }
        })();

        expect(error).toBeInstanceOf(AmountNotRoundedException);
        expect((error as AmountNotRoundedException).toResponse()).toStrictEqual({
            amountCents: 1234,
            code: "AMOUNT_NOT_ROUNDED",
            direction: "floor",
            message: "The amount 1234 is not a multiple of 500 cents (multipleOf5)",
            rounding: "multipleOf5",
            suggestedCents: 1000
        });
    });

    it("suggests it rounded up for ceil", () => {
        expect.hasAssertions();
        expect(() => {
            assertAmountRounded(1234, "dollar", "ceil");
        }).toThrow(expect.objectContaining({ direction: "ceil", suggestedCents: 1300 }));
    });
});
