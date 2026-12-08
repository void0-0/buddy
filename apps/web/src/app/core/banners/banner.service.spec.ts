import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { BannerService } from "./banner.service";

describe("the banner service", () => {
    it("shows banners, replaces one with the same id and removes them", () => {
        expect.hasAssertions();

        const service = TestBed.inject(BannerService);
        service.show({ id: "template", messageKey: "banners.a", tone: "warning" });
        service.show({ id: "month", messageKey: "banners.b", tone: "neutral" });
        service.show({ id: "template", messageKey: "banners.c", tone: "destructive" });

        expect(service.banners().map((banner) => `${banner.id}:${banner.messageKey}`)).toStrictEqual([
            "month:banners.b",
            "template:banners.c"
        ]);

        service.remove("month");

        expect(service.banners().map((banner) => banner.id)).toStrictEqual(["template"]);
    });
});
