import { Op, Transaction, UniqueConstraintError } from "sequelize";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { IdGenerator } from "../../../../../../common/ids/id-generator";
import { RowLock } from "../../../../../../common/persistence/row-lock";
import { SettingConcurrentUpdateException } from "../../../domain/exceptions/setting-concurrent-update.exception";
import { SettingsLayer } from "../../../domain/settings-layer.domain";
import type { SequelizeSetting } from "../models/setting.model";
import { SequelizeSettingsRepository } from "./sequelize-settings.repository";

const SETTING_ID = "019b0e2a-a3b4-75c6-81d2-4d5e6f708192";
const HOUSEHOLD_ID = "019b0e2a-3c4d-7e5f-8a6b-7c8d9e0f1a2b";
const MODULE_SCOPE = `household:${HOUSEHOLD_ID}:module:monthly-budget` as const;

interface FakeSettingModel {
    create: ReturnType<typeof vi.fn<(values: object, options: object) => Promise<void>>>;
    destroy: ReturnType<typeof vi.fn<(options: object) => Promise<number>>>;
    findAll: ReturnType<typeof vi.fn<(options: object) => Promise<[]>>>;
    update: ReturnType<typeof vi.fn<(values: object, options: object) => Promise<[number]>>>;
}

class FixedIdGenerator extends IdGenerator {
    public generate(): string {
        return SETTING_ID;
    }
}

function duplicate(index: string): UniqueConstraintError {
    const parent = Object.assign(new Error(`Duplicate entry 'app-amountRounding' for key 'settings.${index}'`), {
        sql: "INSERT"
    });
    return new UniqueConstraintError({
        fields: { [index]: "app-amountRounding" },
        message: "Validation error",
        parent
    });
}

describe("SequelizeSettingsRepository", () => {
    let model: FakeSettingModel;
    let repository: SequelizeSettingsRepository;

    beforeEach(() => {
        model = {
            create: vi.fn<(values: object, options: object) => Promise<void>>(async () => Promise.resolve()),
            destroy: vi.fn<(options: object) => Promise<number>>(async () => Promise.resolve(1)),
            findAll: vi.fn<(options: object) => Promise<[]>>(async () => Promise.resolve([])),
            update: vi.fn<(values: object, options: object) => Promise<[number]>>(async () => Promise.resolve([1]))
        };
        repository = new SequelizeSettingsRepository(
            model as unknown as typeof SequelizeSetting,
            new FixedIdGenerator()
        );
    });

    describe("saveChanges", () => {
        it("soft-deletes the row of a key set to null", async () => {
            expect.hasAssertions();

            await repository.saveChanges(SettingsLayer.of("app", { amountRounding: "dollar" }), {
                amountRounding: null
            });

            expect(model.destroy).toHaveBeenCalledWith({
                transaction: undefined,
                where: { key: "amountRounding", scope: "app" }
            });
            expect(model.create).not.toHaveBeenCalled();
        });

        it("inserts a new row, with a generated id, for a key the layer does not store", async () => {
            expect.hasAssertions();

            await repository.saveChanges(SettingsLayer.empty("app"), { amountRounding: "dollar" });

            expect(model.create).toHaveBeenCalledWith(
                { id: SETTING_ID, key: "amountRounding", scope: "app", value: "dollar" },
                { transaction: undefined }
            );
            expect(model.update).not.toHaveBeenCalled();
        });

        it("updates the live row of a key the layer stores, without reading it again", async () => {
            expect.hasAssertions();

            await repository.saveChanges(SettingsLayer.of(MODULE_SCOPE, { amountRounding: "dollar" }), {
                amountRounding: "evenDollar"
            });

            expect(model.update).toHaveBeenCalledWith(
                { value: "evenDollar" },
                { transaction: undefined, where: { key: "amountRounding", scope: MODULE_SCOPE } }
            );
            expect(model.create).not.toHaveBeenCalled();
        });

        it("maps a duplicate in the (active_scope, key) index to SETTING_CONCURRENT_UPDATE", async () => {
            expect.hasAssertions();

            model.create.mockRejectedValue(duplicate("settings_active_scope_key"));

            await expect(
                repository.saveChanges(SettingsLayer.empty("app"), { amountRounding: "dollar" })
            ).rejects.toThrow(SettingConcurrentUpdateException);
        });

        it.each([
            ["a duplicate in another index", duplicate("PRIMARY")],
            ["any other error", new Error("connection lost")]
        ])("rethrows %s", async (_label, failure) => {
            expect.hasAssertions();

            model.create.mockRejectedValue(failure);

            await expect(repository.saveChanges(SettingsLayer.empty("app"), { amountRounding: "dollar" })).rejects.toBe(
                failure
            );
        });
    });

    describe("findLayers", () => {
        it("reads the layers under the requested lock", async () => {
            expect.hasAssertions();

            await expect(repository.findLayers(["app"], { lock: RowLock.Update })).resolves.toStrictEqual([
                SettingsLayer.empty("app")
            ]);
            expect(model.findAll).toHaveBeenCalledWith(
                expect.objectContaining({ lock: Transaction.LOCK.UPDATE, where: { scope: { [Op.in]: ["app"] } } })
            );
        });
    });

    describe("softDeleteByHousehold", () => {
        it("soft-deletes the household layer and the layers of its modules only", async () => {
            expect.hasAssertions();

            await repository.softDeleteByHousehold(HOUSEHOLD_ID);

            expect(model.destroy).toHaveBeenCalledWith({
                transaction: undefined,
                where: {
                    [Op.or]: [
                        { scope: `household:${HOUSEHOLD_ID}` },
                        { scope: { [Op.like]: `household:${HOUSEHOLD_ID}:module:%` } }
                    ]
                }
            });
        });
    });
});
