import { HttpClient, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import type { UrlTree } from "@angular/router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setupRequiredInterceptor } from "./setup-required.interceptor";
import { SetupStatusService } from "./setup-status.service";

describe("the setup required interceptor", () => {
    let http: HttpClient;
    let controller: HttpTestingController;
    let reset: ReturnType<typeof vi.fn<() => void>>;
    let navigate: ReturnType<typeof vi.fn<(url: UrlTree | string) => Promise<boolean>>>;

    beforeEach(() => {
        reset = vi.fn<() => void>();
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                provideHttpClient(withInterceptors([setupRequiredInterceptor])),
                provideHttpClientTesting(),
                { provide: SetupStatusService, useValue: { reset } }
            ]
        });
        navigate = vi.fn<(url: UrlTree | string) => Promise<boolean>>(async () => Promise.resolve(true));
        vi.spyOn(TestBed.inject(Router), "navigateByUrl").mockImplementation(navigate);
        http = TestBed.inject(HttpClient);
        controller = TestBed.inject(HttpTestingController);
    });

    it("sends to /setup when no household exists any more, and still fails the call", () => {
        expect.hasAssertions();

        const failure = vi.fn<(error: unknown) => void>();
        http.get("/api/households/x/participants").subscribe({ error: failure });
        controller
            .expectOne("/api/households/x/participants")
            .flush({ code: "HOUSEHOLD_SETUP_REQUIRED", message: "setup" }, { status: 409, statusText: "Conflict" });

        expect(reset).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith("/setup");
        expect(failure).toHaveBeenCalledTimes(1);
    });

    it("leaves the other errors alone", () => {
        expect.hasAssertions();

        http.get("/api/households").subscribe({ error: () => undefined });
        controller
            .expectOne("/api/households")
            .flush({ code: "NOT_FOUND", message: "missing" }, { status: 404, statusText: "Not Found" });

        expect(reset).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });
});
