import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { form } from "@angular/forms/signals";
import type { ValidationError } from "@angular/forms/signals";
import { createHouseholdRequestSchema } from "@buddy/contracts";
import { type } from "arktype";
import type { ArkError } from "arktype";
import { describe, expect, it } from "vitest";

import { arkErrorMessage, arkValidator, isArkFieldError } from "./ark-validator";

const amountSchema = type({ amountCents: "0 <= number.integer <= 100", label: "string >= 2" });

function messageKeys(errors: readonly ValidationError[]): string[] {
    return errors.filter((error) => isArkFieldError(error)).map((error) => error.messageKey);
}

describe("arkValidator", () => {
    it("attaches each ArkType error to its field, with a translatable message", () => {
        expect.hasAssertions();

        const model = signal({ name: "   " });
        const householdForm = TestBed.runInInjectionContext(() =>
            form(model, arkValidator(createHouseholdRequestSchema))
        );

        expect(householdForm().valid()).toBe(false);
        expect(householdForm.name().errors()).toMatchObject([
            { code: "pattern", kind: "ark", messageKey: "validation.required", params: {} }
        ]);

        model.set({ name: "x".repeat(121) });

        expect(householdForm.name().errors()).toMatchObject([
            { code: "maxLength", messageKey: "validation.maxLength", params: { limit: 120 } }
        ]);

        model.set({ name: "Maple" });

        expect(householdForm().valid()).toBe(true);
        expect(householdForm.name().errors()).toStrictEqual([]);
    });

    it("reports several fields at once", () => {
        expect.hasAssertions();

        const model = signal({ amountCents: 12.5, label: "x" });
        const amountForm = TestBed.runInInjectionContext(() => form(model, arkValidator(amountSchema)));

        expect(messageKeys(amountForm.amountCents().errors())).toStrictEqual(["validation.integer"]);
        expect(messageKeys(amountForm.label().errors())).toStrictEqual(["validation.minLength"]);
    });
});

/** The issues of a failed validation (none when it passed). */
/** A draft amount, empty (`null`) until typed: refused while empty, as the quick-add rows do. */
const draft = type({
    amount: type("number")
        .or("null")
        .narrow((value, ctx) => value !== null || ctx.mustBe("an amount"))
});

function issuesOf(result: unknown): readonly ArkError[] {
    return result instanceof type.errors ? result.issues : [];
}

describe("arkErrorMessage", () => {
    it("maps the ArkType codes to the validation messages", () => {
        expect.hasAssertions();

        const messages = issuesOf(
            type({ count: "number <= 5", "step?": "number % 5", tag: "/^[a-z]+$/" })({ count: 9, step: 3, tag: "ABC" })
        ).map((error) => arkErrorMessage(error));

        expect(messages).toStrictEqual([
            { messageKey: "validation.max", params: { limit: 5 } },
            { messageKey: "validation.divisor", params: { limit: 5 } },
            { messageKey: "validation.pattern", params: {} }
        ]);
    });

    it("reads a null value refused by any rule as a missing value", () => {
        expect.hasAssertions();

        expect(issuesOf(draft({ amount: null })).map((error) => arkErrorMessage(error))).toStrictEqual([
            { messageKey: "validation.required", params: {} }
        ]);
    });
});
