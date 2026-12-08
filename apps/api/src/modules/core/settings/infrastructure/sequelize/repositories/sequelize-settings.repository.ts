import type { SettingScope } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined } from "@recursyve/nice-ts-utils";
import { Op } from "sequelize";

import type { RepositoryOptions } from "../../../../../../common/persistence/repository-options";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import { SettingsRepository } from "../../../application/repositories/settings.repository";
import type { SettingsLayer } from "../../../domain/settings-layer.domain";
import type { SettingChanges } from "../../../domain/types/setting-changes.type";
import { sequelizeToSettingsLayerDomain } from "../mappers/sequelize-to-settings-layer-domain.mapper";
import { SequelizeSetting } from "../models/setting.model";

/** {@link SettingsRepository} adapter on the `settings` table (one JSON value per scope and key). */
@Injectable()
export class SequelizeSettingsRepository extends SettingsRepository {
    constructor(@InjectModel(SequelizeSetting) private readonly model: typeof SequelizeSetting) {
        super();
    }

    public async findLayers(
        scopes: readonly SettingScope[],
        options: RepositoryOptions = {}
    ): Promise<SettingsLayer[]> {
        const rows = await this.model.findAll({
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
        scope: SettingScope,
        changes: SettingChanges,
        options: RepositoryOptions = {}
    ): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        for (const [key, value] of Object.entries(changes)) {
            if (value === null) {
                await this.model.destroy({ transaction, where: { key, scope } });
            } else if (isDefined(value)) {
                await this.model.upsert({ key, scope, value }, { transaction });
            }
        }
    }
}
