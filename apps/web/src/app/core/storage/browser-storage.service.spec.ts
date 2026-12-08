import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BrowserStorage } from "./browser-storage.service";

describe("browser storage", () => {
    let storage: BrowserStorage;

    beforeEach(() => {
        localStorage.clear();
        storage = TestBed.inject(BrowserStorage);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("reads back what it wrote, and forgets what it removed", () => {
        expect.hasAssertions();

        storage.write("buddy.test", "value");

        expect(storage.read("buddy.test")).toBe("value");

        storage.remove("buddy.test");

        expect(storage.read("buddy.test")).toBeNull();
    });

    it("never throws when storage is refused", () => {
        expect.hasAssertions();

        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("SecurityError");
        });
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });

        expect(() => {
            storage.write("buddy.test", "value");
        }).not.toThrow();
        expect(storage.read("buddy.test")).toBeNull();
    });
});
