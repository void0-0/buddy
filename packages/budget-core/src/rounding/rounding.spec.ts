import { AMOUNT_ROUNDINGS, CENTS_MAX, centsSchema } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import { isConforming, ROUNDING_DIRECTIONS, roundingStep, suggest } from "./rounding.js";

describe("roundingStep", () => {
    it.each([
        { rounding: "exact" as const, step: 1 },
        { rounding: "dollar" as const, step: 100 },
        { rounding: "evenDollar" as const, step: 200 },
        { rounding: "multipleOf5" as const, step: 500 }
    ])("is $step cents for $rounding", ({ rounding, step }) => {
        expect.hasAssertions();
        expect(roundingStep(rounding)).toBe(step);
    });
});

describe("isConforming", () => {
    it.each([
        { amount: 1234, conforming: true, rounding: "exact" as const },
        { amount: 1200, conforming: true, rounding: "dollar" as const },
        { amount: 1250, conforming: false, rounding: "dollar" as const },
        { amount: 1400, conforming: true, rounding: "evenDollar" as const },
        { amount: 1300, conforming: false, rounding: "evenDollar" as const },
        { amount: 2500, conforming: true, rounding: "multipleOf5" as const },
        { amount: 2600, conforming: false, rounding: "multipleOf5" as const },
        { amount: 0, conforming: true, rounding: "multipleOf5" as const }
    ])("says $amount is conforming to $rounding: $conforming", ({ amount, conforming, rounding }) => {
        expect.hasAssertions();
        expect(isConforming(amount, rounding)).toBe(conforming);
    });
});

describe("suggest", () => {
    it.each([
        { amount: 1250, ceil: 1300, floor: 1200, rounding: "dollar" as const },
        { amount: 1201, ceil: 1300, floor: 1200, rounding: "dollar" as const },
        { amount: 1300, ceil: 1400, floor: 1200, rounding: "evenDollar" as const },
        { amount: 250, ceil: 500, floor: 0, rounding: "multipleOf5" as const },
        { amount: 2501, ceil: 3000, floor: 2500, rounding: "multipleOf5" as const },
        { amount: 1234, ceil: 1234, floor: 1234, rounding: "exact" as const }
    ])("rounds $amount to $rounding: down $floor, up $ceil", ({ amount, ceil, floor, rounding }) => {
        expect.hasAssertions();
        expect(suggest(amount, rounding, "floor")).toBe(floor);
        expect(suggest(amount, rounding, "ceil")).toBe(ceil);
    });

    it("rounds a negative amount towards minus infinity for floor and towards zero for ceil", () => {
        expect.hasAssertions();
        expect(suggest(-150, "dollar", "floor")).toBe(-200);
        expect(suggest(-150, "dollar", "ceil")).toBe(-100);
        expect(suggest(-200, "dollar", "floor")).toBe(-200);
    });

    it("keeps a conforming amount unchanged", () => {
        expect.hasAssertions();
        expect(suggest(3000, "multipleOf5", "floor")).toBe(3000);
        expect(suggest(3000, "multipleOf5", "ceil")).toBe(3000);
    });
});

describe("ROUNDING_DIRECTIONS", () => {
    it("rounds incomes down and everything else up", () => {
        expect.hasAssertions();
        expect(ROUNDING_DIRECTIONS).toStrictEqual({
            contribution: "ceil",
            expense: "ceil",
            income: "floor",
            share: "ceil"
        });
    });
});

describe("the cents limit", () => {
    it.each(AMOUNT_ROUNDINGS)("keeps every rounded-up suggestion of a valid amount valid with %s", (rounding) => {
        expect.hasAssertions();

        for (const amount of [CENTS_MAX, CENTS_MAX - 1, CENTS_MAX - roundingStep(rounding) + 1]) {
            const suggested = suggest(amount, rounding, "ceil");

            expect(suggested).toBeLessThanOrEqual(CENTS_MAX);
            expect(centsSchema(suggested)).toBe(suggested);
        }
    });

    it.each(AMOUNT_ROUNDINGS)("is a multiple of the %s step", (rounding) => {
        expect.hasAssertions();
        expect(isConforming(CENTS_MAX, rounding)).toBe(true);
    });
});
