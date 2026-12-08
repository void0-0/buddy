import { TestBed } from "@angular/core/testing";
import { getAppConfig } from "@buddy/api-client";
import { beforeEach, describe, expect, it } from "vitest";

import { createFakeApi, provideFakeApi } from "../../../testing/fake-api";
import type { FakeApi } from "../../../testing/fake-api";
import { AppConfigService, DEFAULT_APP_CONFIG } from "./app-config.service";

describe("the app config", () => {
    let api: FakeApi;

    beforeEach(() => {
        api = createFakeApi();
        TestBed.configureTestingModule({ providers: [provideFakeApi(api)] });
    });

    it("loads the instance currency and time zone", async () => {
        expect.hasAssertions();

        api.handlers.set(getAppConfig, () => ({ currency: "EUR", timeZone: "Europe/Paris" }));
        const service = TestBed.inject(AppConfigService);
        await service.load();

        expect(service.config()).toStrictEqual({ currency: "EUR", timeZone: "Europe/Paris" });
    });

    it("keeps the defaults for an unexpected body or an unreachable API", async () => {
        expect.hasAssertions();

        api.handlers.set(getAppConfig, () => ({ currency: "euro" }));
        const service = TestBed.inject(AppConfigService);
        await service.load();

        expect(service.config()).toStrictEqual(DEFAULT_APP_CONFIG);

        api.handlers.delete(getAppConfig);
        await service.load();

        expect(service.config()).toStrictEqual(DEFAULT_APP_CONFIG);
    });
});
