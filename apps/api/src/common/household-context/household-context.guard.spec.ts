import { DomainErrorCode } from "@buddy/contracts";
import type { ExecutionContext } from "@nestjs/common";
import { UnprocessableEntityException } from "@nestjs/common";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConflictDomainException } from "../domain/exceptions/domain.exception";
import { currentHousehold } from "./current-household.decorator";
import { HouseholdAccess } from "./household-context";
import { HouseholdContextResolver } from "./household-context-resolver";
import { HouseholdContextGuard } from "./household-context.guard";
import type { HouseholdScopedRequest } from "./household-scoped-request";

const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const SETUP_REQUIRED = new ConflictDomainException(DomainErrorCode.HOUSEHOLD_SETUP_REQUIRED, "setup required");

function httpContext(request: HouseholdScopedRequest): ExecutionContext {
    return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

describe("HouseholdContextGuard", () => {
    let guard: HouseholdContextGuard;
    let resolver: Mocked<HouseholdContextResolver>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(HouseholdContextGuard).compile();
        guard = unit;
        resolver = unitRef.get(HouseholdContextResolver);
    });

    it("resolves the household of the route and hands it to the handler", async () => {
        expect.hasAssertions();

        const household = { archived: false, id: HOUSEHOLD_ID };
        resolver.resolve.mockResolvedValue(household);
        const request: HouseholdScopedRequest = { method: "GET", params: { householdId: HOUSEHOLD_ID } };

        await expect(guard.canActivate(httpContext(request))).resolves.toBe(true);
        expect(currentHousehold(undefined, httpContext(request))).toBe(household);
    });

    it.each(["GET", "HEAD", "OPTIONS", "get"])("resolves a %s as a read", async (method) => {
        expect.hasAssertions();

        resolver.resolve.mockResolvedValue({ archived: true, id: HOUSEHOLD_ID });

        await guard.canActivate(httpContext({ method, params: { householdId: HOUSEHOLD_ID } }));

        expect(resolver.resolve).toHaveBeenCalledWith(HOUSEHOLD_ID, HouseholdAccess.Read);
    });

    it.each(["POST", "PATCH", "PUT", "DELETE"])("resolves a %s as a write", async (method) => {
        expect.hasAssertions();

        resolver.resolve.mockResolvedValue({ archived: false, id: HOUSEHOLD_ID });

        await guard.canActivate(httpContext({ method, params: { householdId: HOUSEHOLD_ID } }));

        expect(resolver.resolve).toHaveBeenCalledWith(HOUSEHOLD_ID, HouseholdAccess.Write);
    });

    it("propagates the household context errors", async () => {
        expect.hasAssertions();

        resolver.resolve.mockRejectedValue(SETUP_REQUIRED);

        await expect(
            guard.canActivate(httpContext({ method: "GET", params: { householdId: HOUSEHOLD_ID } }))
        ).rejects.toBe(SETUP_REQUIRED);
    });

    it("answers 422 for an invalid household id once the setup is done", async () => {
        expect.hasAssertions();

        const error: unknown = await guard
            .canActivate(httpContext({ method: "GET", params: { householdId: "42" } }))
            .catch((reason: unknown) => reason);

        expect(error).toBeInstanceOf(UnprocessableEntityException);
        expect((error as UnprocessableEntityException).getResponse()).toMatchObject({
            code: "VALIDATION_FAILED",
            issues: [{ path: ["householdId"] }]
        });
        expect(resolver.resolve).not.toHaveBeenCalled();
    });

    it("answers HOUSEHOLD_SETUP_REQUIRED before checking the id while no household exists", async () => {
        expect.hasAssertions();

        resolver.assertSetupDone.mockRejectedValue(SETUP_REQUIRED);

        await expect(guard.canActivate(httpContext({ method: "GET", params: { householdId: "42" } }))).rejects.toBe(
            SETUP_REQUIRED
        );
    });
});

describe("currentHousehold", () => {
    it("fails loudly when the guard did not run", () => {
        expect.hasAssertions();

        expect(() => currentHousehold(undefined, httpContext({ method: "GET", params: {} }))).toThrow(
            /HouseholdContextGuard/u
        );
    });
});
