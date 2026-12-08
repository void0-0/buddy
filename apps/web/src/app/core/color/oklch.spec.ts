import { describe, expect, it } from "vitest";

import { contrastRatio, hueDistance, oklchToHex, parseOklch, relativeLuminance } from "./oklch";
import type { Oklch } from "./oklch";

const WHITE: Oklch = { alpha: 1, c: 0, h: 0, l: 1 };
const BLACK: Oklch = { alpha: 1, c: 0, h: 0, l: 0 };

describe("parseOklch", () => {
    it("parses lightness as a number or a percentage, and an optional alpha", () => {
        expect.hasAssertions();
        expect(parseOklch("oklch(0.5 0.17 275)")).toStrictEqual({ alpha: 1, c: 0.17, h: 275, l: 0.5 });
        expect(parseOklch("oklch(50% 0.17 275deg / 40%)")).toStrictEqual({ alpha: 0.4, c: 0.17, h: 275, l: 0.5 });
        expect(parseOklch("oklch(1 0 0 / 0.25)")).toStrictEqual({ alpha: 0.25, c: 0, h: 0, l: 1 });
    });

    it("normalizes the hue to 0–360", () => {
        expect.hasAssertions();
        expect(parseOklch("oklch(0.5 0.1 -30)")?.h).toBe(330);
        expect(parseOklch("oklch(0.5 0.1 400)")?.h).toBe(40);
    });

    it("returns null for anything that is not an oklch() color", () => {
        expect.hasAssertions();
        expect(parseOklch("#ffffff")).toBeNull();
        expect(parseOklch("oklch(0.5 0.1)")).toBeNull();
        expect(parseOklch("rgb(0 0 0)")).toBeNull();
    });
});

describe("relativeLuminance and contrastRatio", () => {
    it("gives 1 for white, 0 for black and 21 between them", () => {
        expect.hasAssertions();
        expect(relativeLuminance(WHITE)).toBeCloseTo(1, 4);
        expect(relativeLuminance(BLACK)).toBeCloseTo(0, 4);
        expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(21, 2);
        expect(contrastRatio(WHITE, BLACK)).toBeCloseTo(21, 2);
    });

    it("matches the sRGB luminance of a mid grey", () => {
        expect.hasAssertions();

        // oklch(0.6 0 0) is about #7c7c7c, whose relative luminance is about 0.2.
        expect(relativeLuminance({ alpha: 1, c: 0, h: 0, l: 0.6 })).toBeCloseTo(0.216, 2);
    });
});

describe("hueDistance", () => {
    it("takes the shortest way around the circle", () => {
        expect.hasAssertions();
        expect(hueDistance(10, 350)).toBe(20);
        expect(hueDistance(275, 150)).toBe(125);
        expect(hueDistance(0, 180)).toBe(180);
    });
});

describe("oklchToHex", () => {
    it("converts the primaries and greys", () => {
        expect.hasAssertions();
        expect(oklchToHex(WHITE)).toBe("#ffffff");
        expect(oklchToHex(BLACK)).toBe("#000000");
        expect(oklchToHex({ alpha: 1, c: 0.2577, h: 29.23, l: 0.628 })).toBe("#ff0000");
    });
});
