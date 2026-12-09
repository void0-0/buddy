import { householdSettingScope, SETTING_KEYS } from "@buddy/contracts";
import type { EntityId, SettingScope } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined } from "@recursyve/nice-ts-utils";
import { Op } from "sequelize";

import { IdGenerator } from "../../../../../../common/ids/id-generator";
import type {
    LockingRepositoryOptions,
    RepositoryOptions
} from "../../../../../../common/persistence/repository-options";
import { isUniqueIndexViolation } from "../../../../../../common/persistence/sequelize/is-unique-index-violation";
import { toSequelizeLock } from "../../../../../../common/transactions/sequelize/to-sequelize-lock";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import { SettingsRepository } from "../../../application/repositories/settings.repository";
import { SettingConcurrentUpdateException } from "../../../domain/exceptions/setting-concurrent-update.exception";
import type { SettingsLayer } from "../../../domain/settings-layer.domain";
import type { SettingChanges } from "../../../domain/types/setting-changes.type";
import { sequelizeToSettingsLayerDomain } from "../mappers/sequelize-to-settings-layer-domain.mapper";
import { SequelizeSetting } from "../models/setting.model";

/** Unique index keeping one live row per scope and key (migration `202612081001-create-settings`). */
const SETTINGS_ACTIVE_SCOPE_KEY_INDEX = "settings_active_scope_key";

/**
 * {@link SettingsRepository} adapter on the `settings` table: one live JSON value per scope and key, each row with its
 * own id; a removed key is soft-deleted (paranoid).
 */
@Injectable()
export class SequelizeSettingsRepository extends SettingsRepository {
    constructor(
        @InjectModel(SequelizeSetting) private readonly model: typeof SequelizeSetting,
        private readonly idGenerator: IdGenerator
    ) {
        super();
    }

    public async findLayers(
        scopes: readonly SettingScope[],
        options: LockingRepositoryOptions = {}
    ): Promise<SettingsLayer[]> {
        const rows = await this.model.findAll({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { scope: { [Op.in]: [...scopes] } }
        });
        return scopes.map((scope) =>
            sequelizeToSettingsLayerDomain(
                scope,
                rows.filter((row) => row.scope === scope)
            )
        );
    }

    public async saveChanges(
        layer: SettingsLayer,
        changes: SettingChanges,
        options: RepositoryOptions = {}
    ): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        const { scope } = layer;
        for (const key of SETTING_KEYS) {
            const value = changes[key];
            if (value === null) {
                // Soft delete: the row keeps its `deleted_at`, and setting the key again inserts a new row.
                await this.model.destroy({ transaction, where: { key, scope } });
            } else if (isDefined(value) && isDefined(layer.values[key])) {
                await this.model.update({ value }, { transaction, where: { key, scope } });
            } else if (isDefined(value)) {
                await this.create(scope, key, value, options);
            }
        }
    }

    public async softDeleteByHousehold(householdId: EntityId, options: RepositoryOptions = {}): Promise<void> {
        const scope = householdSettingScope(householdId);
        await this.model.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { [Op.or]: [{ scope }, { scope: { [Op.like]: `${scope}:module:%` } }] }
        });
    }

    /** Inserts a live row; the unique (`active_scope`, `key`) index refuses it when a concurrent request was first. */
    private async create(scope: SettingScope, key: string, value: unknown, options: RepositoryOptions): Promise<void> {
        try {
            await this.model.create(
                { id: this.idGenerator.generate(), key, scope, value },
                { transaction: toSequelizeTransaction(options.transaction) }
            );
        } catch (error) {
            throw isUniqueIndexViolation(error, SETTINGS_ACTIVE_SCOPE_KEY_INDEX)
                ? new SettingConcurrentUpdateException()
                : error;
        }
    }
}
