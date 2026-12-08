import { ServiceUnavailableException } from "@nestjs/common";
import { getConnectionToken } from "@nestjs/sequelize";
import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import type { Sequelize } from "sequelize-typescript";
import { beforeEach, describe, expect, it } from "vitest";

import { HealthService } from "./health.service";

describe("HealthService", () => {
    let service: HealthService;
    let sequelize: Mocked<Sequelize>;

    beforeEach(async () => {
        const { unit, unitRef } = await TestBed.solitary(HealthService).compile();
        service = unit;
        sequelize = unitRef.get(getConnectionToken() as string);
    });

    it("reports ok when the database answers", async () => {
        expect.hasAssertions();

        sequelize.authenticate.mockResolvedValue();

        await expect(service.check()).resolves.toStrictEqual({ database: "ok", status: "ok" });
    });

    it("throws 503 when the database is unreachable", async () => {
        expect.hasAssertions();

        sequelize.authenticate.mockRejectedValue(new Error("connection refused"));

        const error: unknown = await service.check().catch((reason: unknown) => reason);

        expect(error).toBeInstanceOf(ServiceUnavailableException);
        expect((error as ServiceUnavailableException).getResponse()).toStrictEqual({
            database: "down",
            status: "error"
        });
    });
});
