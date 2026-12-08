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
import type { CreateFixedExpenseRepositoryAttributes } from "../../../application/repositories/attributes/create-fixed-expense.repository-attributes";
import type { UpdateFixedExpenseRepositoryAttributes } from "../../../application/repositories/attributes/update-fixed-expense.repository-attributes";
import { FixedExpenseRepository } from "../../../application/repositories/fixed-expense.repository";
import type { FixedExpense } from "../../../domain/fixed-expense.domain";
import { sequelizeToFixedExpenseDomain } from "../mappers/sequelize-to-fixed-expense-domain.mapper";
import { SequelizeFixedExpense } from "../models/fixed-expense.model";

/** {@link FixedExpenseRepository} adapter on the `fixed_expenses` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeFixedExpenseRepository extends FixedExpenseRepository {
    constructor(@InjectModel(SequelizeFixedExpense) private readonly model: typeof SequelizeFixedExpense) {
        super();
    }

    public async create(
        attributes: CreateFixedExpenseRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<FixedExpense> {
        const created = await this.model.create(
            { ...attributes },
            { transaction: toSequelizeTransaction(options.transaction) }
        );
        return sequelizeToFixedExpenseDomain(created);
    }

    public async findAllByAccountId(
        householdId: EntityId,
        accountId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<FixedExpense[]> {
        const rows = await this.model.findAll({
            lock: toSequelizeLock(options.lock),
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { accountId, householdId }
        });
        return rows.map(sequelizeToFixedExpenseDomain);
    }

    public async findAllByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<FixedExpense[]> {
        const rows = await this.model.findAll({
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return rows.map(sequelizeToFixedExpenseDomain);
    }

    public async findById(
        householdId: EntityId,
        id: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<FixedExpense | null> {
        const row = await this.model.findOne({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
        return isDefined(row) ? sequelizeToFixedExpenseDomain(row) : null;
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

    public async update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateFixedExpenseRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.model.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
    }
}
