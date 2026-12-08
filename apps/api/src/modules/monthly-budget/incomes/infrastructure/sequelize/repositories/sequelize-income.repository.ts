import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined } from "@recursyve/nice-ts-utils";

import type {
    LockingRepositoryOptions,
    RepositoryOptions
} from "../../../../../../common/persistence/repository-options";
import { toSequelizeLock } from "../../../../../../common/transactions/sequelize/to-sequelize-lock";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import type { CreateIncomeRepositoryAttributes } from "../../../application/repositories/attributes/create-income.repository-attributes";
import type { UpdateIncomeRepositoryAttributes } from "../../../application/repositories/attributes/update-income.repository-attributes";
import { IncomeRepository } from "../../../application/repositories/income.repository";
import type { Income } from "../../../domain/income.domain";
import { sequelizeToIncomeDomain } from "../mappers/sequelize-to-income-domain.mapper";
import { SequelizeIncome } from "../models/income.model";

/** {@link IncomeRepository} adapter on the `incomes` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeIncomeRepository extends IncomeRepository {
    constructor(@InjectModel(SequelizeIncome) private readonly model: typeof SequelizeIncome) {
        super();
    }

    public async create(
        attributes: CreateIncomeRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<Income> {
        const created = await this.model.create(
            { ...attributes },
            { transaction: toSequelizeTransaction(options.transaction) }
        );
        return sequelizeToIncomeDomain(created);
    }

    public async findAllByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<Income[]> {
        const rows = await this.model.findAll({
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return rows.map(sequelizeToIncomeDomain);
    }

    public async findAllByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<Income[]> {
        const rows = await this.model.findAll({
            lock: toSequelizeLock(options.lock),
            order: [["id", "ASC"]],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, participantId }
        });
        return rows.map(sequelizeToIncomeDomain);
    }

    public async findById(
        householdId: EntityId,
        id: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<Income | null> {
        const row = await this.model.findOne({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
        return isDefined(row) ? sequelizeToIncomeDomain(row) : null;
    }

    public async softDelete(householdId: EntityId, id: EntityId, options: RepositoryOptions = {}): Promise<void> {
        await this.model.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
    }

    public async softDeleteByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<void> {
        await this.model.destroy({ transaction: toSequelizeTransaction(options.transaction), where: { householdId } });
    }

    public async softDeleteByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.model.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, participantId }
        });
    }

    public async update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateIncomeRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.model.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
    }
}
