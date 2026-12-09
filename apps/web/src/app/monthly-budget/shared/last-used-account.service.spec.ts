import { computed } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { LAST_USED_ACCOUNT_STORAGE_KEY, LastUsedAccount } from "./last-used-account.service";

describe("the last used account", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("is read back from the browser storage", () => {
        expect.hasAssertions();

        localStorage.setItem(`${LAST_USED_ACCOUNT_STORAGE_KEY}.h1`, "a1");

        expect(TestBed.inject(LastUsedAccount).read("h1")).toBe("a1");
        expect(TestBed.inject(LastUsedAccount).read("h2")).toBeNull();
    });

    it("updates what follows it at once, and persists it", () => {
        expect.hasAssertions();

        const lastUsed = TestBed.inject(LastUsedAccount);
        const shown = computed(() => lastUsed.read("h1"));

        expect(shown()).toBeNull();

        lastUsed.remember("h1", "a2");

        expect(shown()).toBe("a2");
        expect(localStorage.getItem(`${LAST_USED_ACCOUNT_STORAGE_KEY}.h1`)).toBe("a2");
    });
});
