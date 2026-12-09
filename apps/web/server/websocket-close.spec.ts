import { describe, expect, it } from "vitest";

import { relayCloseCode } from "./websocket-close";

describe("relayCloseCode", () => {
    it.each([[1000], [1001], [1003], [1008], [1011], [1014], [3000], [4000], [4999]])("relays %i as it is", (code) => {
        expect.hasAssertions();
        expect(relayCloseCode(code)).toBe(code);
    });

    it("turns a clean closure with no status into 1000", () => {
        expect.hasAssertions();
        expect(relayCloseCode(1005)).toBe(1000);
    });

    it.each([[1004], [1006], [1015], [1016], [2999], [5000], [0]])("turns the reserved code %i into 1011", (code) => {
        expect.hasAssertions();
        expect(relayCloseCode(code)).toBe(1011);
    });
});
