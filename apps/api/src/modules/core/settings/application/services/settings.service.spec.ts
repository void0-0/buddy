import { TestBed } from "@suites/unit";
import type { Mocked } from "@suites/unit";
import { beforeEach, describe, expect, it } from "vitest";

import { ConcurrentUpdateException } from "../../../../../common/domain/exceptions/concurrent-update.exception";
import { RowLock } from "../../../../../common/persistence/row-lock";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { MockDatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory.mock";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import { SettingConcurrentUpdateException } from "../../domain/exceptions/setting-concurrent-update.exception";
import { SettingsLayer } from "../../domain/settings-layer.domain";
import { SettingsRepository } from "../repositories/settings.repository";
import { SettingsService } from "./settings.service";

const MODULE_SCOPE = "module:monthly-budget";

describe("SettingsService", () => {
    /** The repository returns these layers (an empty one for any other scope), for the scopes it is asked. */
    function givenLayers(...layers: SettingsLayer[]): void {
        repository.findLayers.mockImplementation(async (scopes) =>
            Promise.resolve(
                scopes.map((scope) => layers.find((layer) => layer.scope === scope) ?? SettingsLayer.empty(scope))
            )
        );
    }

    let service: SettingsService;
    let repository: Mocked<SettingsRepository>;
    let publisher: Mocked<RealtimeEventPublisher>;
    let transactions: MockDatabaseTransactionsFactory;

    beforeEach(async () => {
        transactions = new MockDatabaseTransactionsFactory();
        const { unit, unitRef } = await TestBed.solitary(SettingsService)
            .mock(DatabaseTransactionsFactory)
            .final(transactions)
            .compile();
        service = unit;
        repository = unitRef.get(SettingsRepository);
        publisher = unitRef.get(RealtimeEventPublisher);
    });

    describe("get", () => {
        it("returns the code defaults for an empty app layer", async () => {
            expect.hasAssertions();

            repository.findLayers.mockResolvedValue([SettingsLayer.empty("app")]);

            await expect(service.get("app")).resolves.toStrictEqual({
                effective: { amountRounding: "exact" },
                scope: "app",
                values: {}
            });
            expect(repository.findLayers).toHaveBeenCalledWith(["app"]);
        });

        it("resolves a module through its layer, then the app layer", async () => {
            expect.hasAssertions();

            repository.findLayers.mockResolvedValue([
                SettingsLayer.empty(MODULE_SCOPE),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            ]);

            await expect(service.get(MODULE_SCOPE)).resolves.toStrictEqual({
                effective: { amountRounding: "dollar" },
                scope: MODULE_SCOPE,
                values: {}
            });
            expect(repository.findLayers).toHaveBeenCalledWith([MODULE_SCOPE, "app"]);
        });
    });

    describe("effective", () => {
        it("prefers the module layer over the app layer", async () => {
            expect.hasAssertions();

            repository.findLayers.mockResolvedValue([
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            ]);

            await expect(service.effective(MODULE_SCOPE)).resolves.toStrictEqual({ amountRounding: "multipleOf5" });
        });
    });

    describe("update", () => {
        it("stores a value in the layer and publishes the change after the commit", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.empty(MODULE_SCOPE), SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(
                service.update(MODULE_SCOPE, { values: { amountRounding: "evenDollar" } })
            ).resolves.toStrictEqual({
                effective: { amountRounding: "evenDollar" },
                scope: MODULE_SCOPE,
                values: { amountRounding: "evenDollar" }
            });

            const transaction = transactions.spawned[0];

            expect(repository.findLayers.mock.calls).toStrictEqual([
                [[MODULE_SCOPE], { lock: RowLock.Update, transaction }],
                [["app"], { transaction }]
            ]);
            expect(repository.saveChanges).toHaveBeenCalledWith(
                SettingsLayer.empty(MODULE_SCOPE),
                { amountRounding: "evenDollar" },
                { transaction }
            );
            expect(publisher.publish).toHaveBeenCalledWith(
                { action: "updated", entity: "setting", id: MODULE_SCOPE },
                transaction
            );
            expect(transaction?.committed).toBe(true);
        });

        it("removes a value set to null, so the module inherits the app again", async () => {
            expect.hasAssertions();

            givenLayers(
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                SettingsLayer.of("app", { amountRounding: "dollar" })
            );

            await expect(service.update(MODULE_SCOPE, { values: { amountRounding: null } })).resolves.toStrictEqual({
                effective: { amountRounding: "dollar" },
                scope: MODULE_SCOPE,
                values: {}
            });
            expect(repository.saveChanges).toHaveBeenCalledWith(
                SettingsLayer.of(MODULE_SCOPE, { amountRounding: "multipleOf5" }),
                { amountRounding: null },
                { transaction: transactions.spawned[0] }
            );
        });

        it("falls back to the code default when the app value is removed", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(service.update("app", { values: { amountRounding: null } })).resolves.toStrictEqual({
                effective: { amountRounding: "exact" },
                scope: "app",
                values: {}
            });
        });

        it("writes and publishes nothing when nothing changes", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.of("app", { amountRounding: "dollar" }));

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).resolves.toStrictEqual({
                effective: { amountRounding: "dollar" },
                scope: "app",
                values: { amountRounding: "dollar" }
            });
            expect(repository.saveChanges).not.toHaveBeenCalled();
            expect(publisher.publish).not.toHaveBeenCalled();
        });

        it("answers SETTING_CONCURRENT_UPDATE when the transaction retries are exhausted", async () => {
            expect.hasAssertions();

            transactions.spawn = async () => Promise.reject(new ConcurrentUpdateException());

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).rejects.toThrow(
                SettingConcurrentUpdateException
            );
        });

        it("lets a concurrent update conflict through, without publishing", async () => {
            expect.hasAssertions();

            givenLayers(SettingsLayer.empty("app"));
            repository.saveChanges.mockRejectedValue(new SettingConcurrentUpdateException());

            await expect(service.update("app", { values: { amountRounding: "dollar" } })).rejects.toThrow(
                SettingConcurrentUpdateException
            );
            expect(publisher.publish).not.toHaveBeenCalled();
            expect(transactions.spawned[0]?.rolledBack).toBe(true);
        });
    });
});
