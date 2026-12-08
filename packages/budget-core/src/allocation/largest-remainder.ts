import { isDefined } from "@recursyve/nice-ts-utils";

/**
 * Splits `total` integer units in proportion to `weights` with the largest remainder method: each index gets the
 * floor of its exact quota, then the units left go one by one to the largest fractional remainders (ties: larger
 * weight first, then lower index). The result always adds up to `total` exactly.
 *
 * The arithmetic runs on bigints, so large amounts and weights never lose precision.
 */
export function largestRemainder(total: number, weights: readonly number[]): number[] {
    assertAllocation(total, weights);

    const totalUnits = BigInt(total);
    const bigWeights = weights.map((weight) => BigInt(weight));
    const weightSum = bigWeights.reduce((sum, weight) => sum + weight, 0n);

    const quotas = bigWeights.map((weight) => totalUnits * weight);
    const allocation = quotas.map((quota) => quota / weightSum);
    const remainders = quotas.map((quota) => quota % weightSum);

    const allocated = allocation.reduce((sum, units) => sum + units, 0n);
    const ranking = rankByRemainder(remainders, bigWeights);
    for (const index of ranking.slice(0, Number(totalUnits - allocated))) {
        allocation[index] = (allocation[index] ?? 0n) + 1n;
    }

    return allocation.map(Number);
}

/**
 * Splits `total` cents in proportion to `weights`, in multiples of `step` cents, with the largest remainder method.
 * When `total` is not itself a multiple of `step`, the cents left over go to the index ranked first, so the result
 * still adds up to `total` exactly.
 */
export function largestRemainderInSteps(total: number, weights: readonly number[], step: number): number[] {
    assertAllocation(total, weights);
    if (!Number.isSafeInteger(step) || step < 1) {
        throw new RangeError(`Invalid rounding step: ${step}`);
    }

    const units = Math.floor(total / step);
    const leftoverCents = total - units * step;
    const allocation = largestRemainder(units, weights).map((unitCount) => unitCount * step);

    if (leftoverCents > 0) {
        const bigWeights = weights.map((weight) => BigInt(weight));
        const weightSum = bigWeights.reduce((sum, weight) => sum + weight, 0n);
        const remainders = bigWeights.map((weight) => (BigInt(units) * weight) % weightSum);
        const [first] = rankByRemainder(remainders, bigWeights);
        if (isDefined(first)) {
            allocation[first] = (allocation[first] ?? 0) + leftoverCents;
        }
    }

    return allocation;
}

function assertAllocation(total: number, weights: readonly number[]): void {
    if (!Number.isSafeInteger(total) || total < 0) {
        throw new RangeError(`Invalid total to allocate: ${total}`);
    }
    if (weights.some((weight) => !Number.isSafeInteger(weight) || weight < 0)) {
        throw new RangeError("Weights must be non-negative integers");
    }
    if (!weights.some((weight) => weight > 0)) {
        throw new RangeError("At least one weight must be positive");
    }
}

function rankByRemainder(remainders: readonly bigint[], weights: readonly bigint[]): number[] {
    return remainders
        .map((remainder, index) => ({ index, remainder, weight: weights[index] ?? 0n }))
        .toSorted((a, b) => {
            if (a.remainder !== b.remainder) {
                return a.remainder > b.remainder ? -1 : 1;
            }
            if (a.weight !== b.weight) {
                return a.weight > b.weight ? -1 : 1;
            }
            return a.index - b.index;
        })
        .map(({ index }) => index);
}
