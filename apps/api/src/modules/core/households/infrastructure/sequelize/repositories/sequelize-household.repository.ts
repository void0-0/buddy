import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined } from "@recursyve/nice-ts-utils";
import { Op } from "sequelize";
import type { Order } from "sequelize";

import type {
    LockingRepositoryOptions,
    RepositoryOptions
} from "../../../../../../common/persistence/repository-options";
import { toSequelizeLock } from "../../../../../../common/transactions/sequelize/to-sequelize-lock";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import type { CreateHouseholdRepositoryAttributes } from "../../../application/repositories/attributes/create-household.repository-attributes";
import type { UpdateHouseholdRepositoryAttributes } from "../../../application/repositories/attributes/update-household.repository-attributes";
import { HouseholdRepository } from "../../../application/repositories/household.repository";
import type { Household } from "../../../domain/household.domain";
import { sequelizeToHouseholdDomain } from "../mappers/sequelize-to-household-domain.mapper";
import { SequelizeHousehold } from "../models/household.model";

const BY_NAME: Order = [
    ["name", "ASC"],
    ["id", "ASC"]
];

/** {@link HouseholdRepository} adapter on the `households` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeHouseholdRepository extends HouseholdRepository {
    constructor(@InjectModel(SequelizeHousehold) private readonly model: typeof SequelizeHousehold) {
        super();
    }

    public async count(options: RepositoryOptions = {}): Promise<number> {
        return this.model.count({ transaction: toSequelizeTransaction(options.transaction) });
    }

    public async create(
        attributes: CreateHouseholdRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<Household> {
        const created = await this.model.create(
            { archivedAt: null, id: attributes.id, name: attributes.name },
            { transaction: toSequelizeTransaction(options.transaction) }
        );
        return sequelizeToHouseholdDomain(created);
    }

    public async findAll(options: RepositoryOptions = {}): Promise<Household[]> {
        const rows = await this.model.findAll({
            order: BY_NAME,
            transaction: toSequelizeTransaction(options.transaction)
        });
        return rows.map(sequelizeToHouseholdDomain);
    }

    public async findAllActive(options: RepositoryOptions = {}): Promise<Household[]> {
        const rows = await this.model.findAll({
            order: BY_NAME,
            transaction: toSequelizeTransaction(options.transaction),
            where: { archivedAt: { [Op.is]: null } }
        });
        return rows.map(sequelizeToHouseholdDomain);
    }

    public async findAllActiveOrWithId(id: EntityId, options: LockingRepositoryOptions = {}): Promise<Household[]> {
        const rows = await this.model.findAll({
            lock: toSequelizeLock(options.lock),
            order: [["id", "ASC"]],
            transaction: toSequelizeTransaction(options.transaction),
            where: { [Op.or]: [{ archivedAt: { [Op.is]: null } }, { id }] }
        });
        return rows.map(sequelizeToHouseholdDomain);
    }

    public async findById(id: EntityId, options: LockingRepositoryOptions = {}): Promise<Household | null> {
        const row = await this.model.findByPk(id, {
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction)
        });
        return isDefined(row) ? sequelizeToHouseholdDomain(row) : null;
    }

    public async softDelete(id: EntityId, options: RepositoryOptions = {}): Promise<void> {
        await this.model.destroy({ transaction: toSequelizeTransaction(options.transaction), where: { id } });
    }

    public async update(
        id: EntityId,
        attributes: UpdateHouseholdRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.model.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { id }
        });
    }
}
