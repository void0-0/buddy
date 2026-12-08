import { HttpClient, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { realtimeOriginInterceptor } from "./realtime-origin.interceptor";
import { RealtimeSocketId } from "./realtime-socket-id.service";

describe("the realtime origin interceptor", () => {
    let http: HttpClient;
    let controller: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(withInterceptors([realtimeOriginInterceptor])), provideHttpClientTesting()]
        });
        http = TestBed.inject(HttpClient);
        controller = TestBed.inject(HttpTestingController);
    });

    it("sends the socket id of this tab with API requests once connected", () => {
        expect.hasAssertions();

        http.get("/api/households").subscribe();

        expect(controller.expectOne("/api/households").request.headers.has("x-buddy-socket-id")).toBe(false);

        TestBed.inject(RealtimeSocketId).set("Ab3_x-9QzLmNoPqRsTuV");
        http.get("/api/households").subscribe();
        http.get("i18n/en.json").subscribe();

        expect(controller.expectOne("/api/households").request.headers.get("x-buddy-socket-id")).toBe(
            "Ab3_x-9QzLmNoPqRsTuV"
        );
        expect(controller.expectOne("i18n/en.json").request.headers.has("x-buddy-socket-id")).toBe(false);
    });
});
