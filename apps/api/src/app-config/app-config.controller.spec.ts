import { describe, expect, it } from "vitest";

import { AppConfigController } from "./app-config.controller";

describe("AppConfigController", () => {
    it("exposes the currency and the time zone of the environment", () => {
        expect.hasAssertions();

        const controller = new AppConfigController({ CURRENCY: "EUR", TZ: "Europe/Paris" });

        expect(controller.get()).toStrictEqual({ currency: "EUR", timeZone: "Europe/Paris" });
    });
});
