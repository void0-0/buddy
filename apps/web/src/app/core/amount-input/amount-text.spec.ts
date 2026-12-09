import { describe, expect, it } from "vitest";

import { amountSeparators, formatAmountForInput, parseAmountInput } from "./amount-text";

describe("the amount text", () => {
    it("formats cents for editing, without the currency, in English and in French", () => {
        expect.hasAssertions();
        expect(formatAmountForInput(123_450, "en")).toBe("1,234.50");
        expect(formatAmountForInput(123_450, "fr")).toBe("1 234,50");
        expect(formatAmountForInput(5, "en")).toBe("0.05");
        expect(formatAmountForInput(null, "fr")).toBe("");
    });

    it("reads the separators the formatted amount uses, in English and in French", () => {
        expect.hasAssertions();
        expect(amountSeparators("en")).toStrictEqual({ decimalMarker: ".", thousandSeparator: "," });

        expect(amountSeparators("fr")).toStrictEqual({ decimalMarker: ",", thousandSeparator: " " });
        expect(formatAmountForInput(123_450, "fr")).toBe("1 234,50");
    });

    it.each([
        ["12", 1200],
        ["12.5", 1250],
        ["12,50", 1250],
        ["1,234.56", 123_456],
        ["1 234,56 $", 123_456],
        ["1 234,56 $", 123_456],
        ["$1234", 123_400],
        ["1,234", 123_400],
        ["0,05", 5],
        [".5", 50]
    ])("reads %j as %i cents", (text, cents) => {
        expect.hasAssertions();
        expect(parseAmountInput(text)).toStrictEqual({ cents, kind: "amount" });
    });

    it("reads blank text as no amount", () => {
        expect.hasAssertions();
        expect(parseAmountInput("  ")).toStrictEqual({ kind: "empty" });
    });

    it.each(["-5", "abc", "12.3.4x", "1e5", "100000000000.01", "."])("refuses %j", (text) => {
        expect.hasAssertions();
        expect(parseAmountInput(text)).toStrictEqual({ kind: "invalid" });
    });
});
