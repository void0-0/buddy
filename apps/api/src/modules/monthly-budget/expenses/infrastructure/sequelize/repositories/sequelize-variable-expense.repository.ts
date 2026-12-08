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
import type { CreateVariableExpenseRepositoryAttributes } from "../../../application/repositories/attributes/create-variable-expense.repository-attributes";
import type { UpdateVariableExpenseRepositoryAttributes } from "../../../application/repositories/attributes/update-variable-expense.repository-attributes";
import { VariableExpenseRepository } from "../../../application/repositories/variable-expense.repository";
import type { VariableExpense } from "../../../domain/variable-expense.domain";
import { sequelizeToVariableExpenseDomain } from "../mappers/sequelize-to-variable-expense-domain.mapper";
import { SequelizeVariableExpense } from "../models/variable-expense.model";

/** {@link VariableExpenseRepository} adapter on the `variable_expenses` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeVariableExpenseRepository extends VariableExpenseRepository {
    constructor(@InjectModel(SequelizeVariableExpense) private readonly model: typeof SequelizeVariableExpense) {
        super();
    }

    public async create(
        attributes: CreateVariableExpenseRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<VariableExpense> {
        const created = await this.model.create(
            { ...attributes },
            { transaction: toSequelizeTransaction(options.transaction) }
        );
        return sequelizeToVariableExpenseDomain(created);
    }

    public async findAllByAccountId(
        householdId: EntityId,
        accountId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<VariableExpense[]> {
        const rows = await this.model.findAll({
            lock: toSequelizeLock(options.lock),
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { accountId, householdId }
        });
        return rows.map(sequelizeToVariableExpenseDomain);
    }

    public async findAllByHouseholdId(
        householdId: EntityId,
        options: RepositoryOptions = {}
    ): Promise<VariableExpense[]> {
        const rows = await this.model.findAll({
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return rows.map(sequelizeToVariableExpenseDomain);
    }

    public async findById(
        householdId: EntityId,
        id: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<VariableExpense | null> {
        const row = await this.model.findOne({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
        return isDefined(row) ? sequelizeToVariableExpenseDomain(row) : null;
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
        attributes: UpdateVariableExpenseRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.model.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
    }
}
