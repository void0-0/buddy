import type { EntityId, Month } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined } from "@recursyve/nice-ts-utils";
import { Op } from "sequelize";

import { ConcurrentUpdateException } from "../../../../../../common/domain/exceptions/concurrent-update.exception";
import type {
    LockingRepositoryOptions,
    RepositoryOptions
} from "../../../../../../common/persistence/repository-options";
import { isUniqueIndexViolation } from "../../../../../../common/persistence/sequelize/is-unique-index-violation";
import { toSequelizeLock } from "../../../../../../common/transactions/sequelize/to-sequelize-lock";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import type { CreateBudgetMonthPaycheckRepositoryAttributes } from "../../../application/repositories/attributes/create-budget-month-paycheck.repository-attributes";
import type { CreateBudgetMonthRepositoryAttributes } from "../../../application/repositories/attributes/create-budget-month.repository-attributes";
import type { UpdateBudgetMonthLineRepositoryAttributes } from "../../../application/repositories/attributes/update-budget-month-line.repository-attributes";
import type { UpdateBudgetMonthRepositoryAttributes } from "../../../application/repositories/attributes/update-budget-month.repository-attributes";
import { BudgetMonthRepository } from "../../../application/repositories/budget-month.repository";
import type { BudgetMonth, BudgetMonthOverview } from "../../../domain/budget-month.domain";
import {
    sequelizeToBudgetMonthDomain,
    sequelizeToBudgetMonthOverview
} from "../mappers/sequelize-to-budget-month-domain.mapper";
import { SequelizeBudgetMonthLine } from "../models/budget-month-line.model";
import { SequelizeBudgetMonthPaycheck } from "../models/budget-month-paycheck.model";
import { SequelizeBudgetMonth } from "../models/budget-month.model";

/** Unique index keeping one live budget month per household and month. */
const ACTIVE_MONTH_INDEX = "budget_months_active_month";

/**
 * {@link BudgetMonthRepository} adapter on the `budget_months`, `budget_month_paychecks` and `budget_month_lines`
 * tables (paranoid: soft-deleted rows are filtered out).
 */
@Injectable()
export class SequelizeBudgetMonthRepository extends BudgetMonthRepository {
    constructor(
        @InjectModel(SequelizeBudgetMonth) private readonly budgetMonthModel: typeof SequelizeBudgetMonth,
        @InjectModel(SequelizeBudgetMonthPaycheck) private readonly paycheckModel: typeof SequelizeBudgetMonthPaycheck,
        @InjectModel(SequelizeBudgetMonthLine) private readonly lineModel: typeof SequelizeBudgetMonthLine
    ) {
        super();
    }

    public async create(
        attributes: CreateBudgetMonthRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        try {
            await this.budgetMonthModel.create(
                { ...attributes },
                { transaction: toSequelizeTransaction(options.transaction) }
            );
        } catch (error) {
            if (isUniqueIndexViolation(error, ACTIVE_MONTH_INDEX)) {
                throw new ConcurrentUpdateException();
            }
            throw error;
        }
    }

    public async createContent(
        householdId: EntityId,
        budgetMonthId: EntityId,
        paychecks: readonly CreateBudgetMonthPaycheckRepositoryAttributes[],
        options: RepositoryOptions = {}
    ): Promise<void> {
        if (paychecks.length === 0) {
            return;
        }
        const transaction = toSequelizeTransaction(options.transaction);
        await this.paycheckModel.bulkCreate(
            paychecks.map(({ lines: _lines, ...paycheck }) => ({ ...paycheck, budgetMonthId, householdId })),
            { transaction }
        );
        const lines = paychecks.flatMap((paycheck) =>
            paycheck.lines.map((line) => ({
                ...line,
                budgetMonthId,
                householdId,
                paid: false,
                paidAt: null,
                paycheckId: paycheck.id
            }))
        );
        if (lines.length > 0) {
            await this.lineModel.bulkCreate(lines, { transaction });
        }
    }

    public async findAllOverviews(
        householdId: EntityId,
        options: RepositoryOptions = {}
    ): Promise<BudgetMonthOverview[]> {
        const transaction = toSequelizeTransaction(options.transaction);
        const budgetMonths = await this.budgetMonthModel.findAll({
            order: [["month", "ASC"]],
            transaction,
            where: { householdId }
        });
        if (budgetMonths.length === 0) {
            return [];
        }
        const lines = await this.lineModel.findAll({
            attributes: ["id", "budgetMonthId", "paid"],
            transaction,
            where: { budgetMonthId: { [Op.in]: budgetMonths.map((budgetMonth) => budgetMonth.id) }, householdId }
        });
        return budgetMonths.map((budgetMonth) =>
            sequelizeToBudgetMonthOverview(
                budgetMonth,
                lines.filter((line) => line.budgetMonthId === budgetMonth.id)
            )
        );
    }

    public async findByMonth(
        householdId: EntityId,
        month: Month,
        options: LockingRepositoryOptions = {}
    ): Promise<BudgetMonth | null> {
        const lock = toSequelizeLock(options.lock);
        const transaction = toSequelizeTransaction(options.transaction);
        const budgetMonth = await this.budgetMonthModel.findOne({ lock, transaction, where: { householdId, month } });
        if (!isDefined(budgetMonth)) {
            return null;
        }
        const where = { budgetMonthId: budgetMonth.id, householdId };
        const paychecks = await this.paycheckModel.findAll({
            lock,
            order: [
                ["sortOrder", "ASC"],
                ["id", "ASC"]
            ],
            transaction,
            where
        });
        const lines = await this.lineModel.findAll({
            lock,
            order: [
                ["sortOrder", "ASC"],
                ["id", "ASC"]
            ],
            transaction,
            where
        });
        return sequelizeToBudgetMonthDomain({ budgetMonth, lines, paychecks });
    }

    public async softDeleteByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        await this.lineModel.destroy({ transaction, where: { householdId } });
        await this.paycheckModel.destroy({ transaction, where: { householdId } });
        await this.budgetMonthModel.destroy({ transaction, where: { householdId } });
    }

    public async softDeleteContent(
        householdId: EntityId,
        budgetMonthId: EntityId,
        options: RepositoryOptions = {}
    ): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        await this.lineModel.destroy({ transaction, where: { budgetMonthId, householdId } });
        await this.paycheckModel.destroy({ transaction, where: { budgetMonthId, householdId } });
    }

    public async update(
        householdId: EntityId,
        id: EntityId,
        attributes: UpdateBudgetMonthRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.budgetMonthModel.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
    }

    public async updateLine(
        householdId: EntityId,
        lineId: EntityId,
        attributes: UpdateBudgetMonthLineRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.lineModel.update(attributes, {
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id: lineId }
        });
    }
}
