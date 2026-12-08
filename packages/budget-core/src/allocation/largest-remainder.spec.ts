import { describe, expect, it } from "vitest";

import { largestRemainder, largestRemainderInSteps } from "./largest-remainder.js";

function sum(values: readonly number[]): number {
    return values.reduce((total, value) => total + value, 0);
}

describe("largestRemainder", () => {
    it.each([
        { expected: [34, 33, 33], total: 100, weights: [1, 1, 1] },
        { expected: [50, 50], total: 100, weights: [1, 1] },
        { expected: [1, 0, 0], total: 1, weights: [1, 1, 1] },
        { expected: [40, 60], total: 100, weights: [2, 3] },
        { expected: [0, 7, 0], total: 7, weights: [0, 5, 0] },
        { expected: [0, 0], total: 0, weights: [3, 4] },
        { expected: [3, 2, 2], total: 7, weights: [3, 2, 2] }
    ])("splits $total by $weights into $expected", ({ expected, total, weights }) => {
        expect.hasAssertions();
        expect(largestRemainder(total, weights)).toStrictEqual(expected);
    });

    it("gives a tied unit to the larger weight, then to the lower index", () => {
        expect.hasAssertions();

        // Quotas 1.5 and 0.5 (remainders tie at one half): the larger weight wins.
        expect(largestRemainder(2, [3, 1])).toStrictEqual([2, 0]);
        // Quotas 2.5 / 2.5: same remainder and weight, the lower index wins.
        expect(largestRemainder(5, [1, 1])).toStrictEqual([3, 2]);
    });

    it("always adds up exactly and keeps each part within one unit of its quota", () => {
        expect.hasAssertions();

        const weightSets = [[1], [1, 2], [7, 3, 1], [200_000, 310_000], [1, 1, 1, 1, 1, 1, 1], [999_999, 1, 37]];
        for (const weights of weightSets) {
            const weightSum = sum(weights);
            for (const total of [0, 1, 2, 3, 10, 99, 1001, 123_457]) {
                const parts = largestRemainder(total, weights);

                expect(sum(parts)).toBe(total);

                for (const [index, weight] of weights.entries()) {
                    const quota = (total * weight) / weightSum;

                    expect(parts[index]).toBeGreaterThanOrEqual(Math.floor(quota));
                    expect(parts[index]).toBeLessThanOrEqual(Math.ceil(quota));
                }
            }
        }
    });

    it("stays exact with amounts and weights beyond double precision products", () => {
        expect.hasAssertions();

        const parts = largestRemainder(9_000_000_000_000, [3_000_000_007, 5_000_000_011, 1]);

        expect(sum(parts)).toBe(9_000_000_000_000);
    });

    it.each([
        { total: -1, weights: [1] },
        { total: 1.5, weights: [1] },
        { total: 10, weights: [0, 0] },
        { total: 10, weights: [] },
        { total: 10, weights: [1, -1] },
        { total: 10, weights: [0.5] }
    ])("rejects total $total with weights $weights", ({ total, weights }) => {
        expect.hasAssertions();
        expect(() => largestRemainder(total, weights)).toThrow(RangeError);
    });
});

describe("largestRemainderInSteps", () => {
    it("splits in whole steps", () => {
        expect.hasAssertions();
        expect(largestRemainderInSteps(100_000, [1, 1, 1], 100)).toStrictEqual([33_400, 33_300, 33_300]);
        expect(largestRemainderInSteps(1500, [2, 1], 500)).toStrictEqual([1000, 500]);
    });

    it("gives the cents left over by a non-conforming total to the index ranked first", () => {
        expect.hasAssertions();

        const parts = largestRemainderInSteps(1050, [1, 1], 100);

        expect(parts).toStrictEqual([550, 500]);
        expect(sum(parts)).toBe(1050);
    });

    it("splits at the cent with a step of 1", () => {
        expect.hasAssertions();
        expect(largestRemainderInSteps(100, [1, 1, 1], 1)).toStrictEqual(largestRemainder(100, [1, 1, 1]));
    });

    it("rejects an invalid step", () => {
        expect.hasAssertions();
        expect(() => largestRemainderInSteps(100, [1], 0)).toThrow(RangeError);
    });
});
