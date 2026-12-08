import type { ExpenseRef } from "@buddy/budget-core";
import type { EntityId } from "@buddy/contracts";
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
import type { CreateTemplateLineRepositoryAttributes } from "../../../application/repositories/attributes/create-template-line.repository-attributes";
import type { CreateTemplateRepositoryAttributes } from "../../../application/repositories/attributes/create-template.repository-attributes";
import type { TemplateLineAmountsRepositoryAttributes } from "../../../application/repositories/attributes/template-line-amounts.repository-attributes";
import { TemplateRepository } from "../../../application/repositories/template.repository";
import type { Template } from "../../../domain/template.domain";
import { sequelizeToTemplateDomain } from "../mappers/sequelize-to-template-domain.mapper";
import { SequelizeTemplateContribution } from "../models/template-contribution.model";
import { SequelizeTemplateLine } from "../models/template-line.model";
import { SequelizeTemplateShare } from "../models/template-share.model";
import { SequelizeTemplate } from "../models/template.model";
import { diffAmountRows } from "./diff-amount-rows";

/** Unique index keeping one live template per household. */
const ACTIVE_HOUSEHOLD_INDEX = "templates_active_household_id";

/**
 * {@link TemplateRepository} adapter on the `templates`, `template_lines`, `template_shares` and
 * `template_contributions` tables (paranoid: soft-deleted rows are filtered out).
 */
@Injectable()
export class SequelizeTemplateRepository extends TemplateRepository {
    constructor(
        @InjectModel(SequelizeTemplate) private readonly templateModel: typeof SequelizeTemplate,
        @InjectModel(SequelizeTemplateLine) private readonly lineModel: typeof SequelizeTemplateLine,
        @InjectModel(SequelizeTemplateShare) private readonly shareModel: typeof SequelizeTemplateShare,
        @InjectModel(SequelizeTemplateContribution)
        private readonly contributionModel: typeof SequelizeTemplateContribution
    ) {
        super();
    }

    public async create(
        attributes: CreateTemplateRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        try {
            await this.templateModel.create(
                { ...attributes },
                { transaction: toSequelizeTransaction(options.transaction) }
            );
        } catch (error) {
            if (isUniqueIndexViolation(error, ACTIVE_HOUSEHOLD_INDEX)) {
                throw new ConcurrentUpdateException();
            }
            throw error;
        }
    }

    public async createLines(
        householdId: EntityId,
        templateId: EntityId,
        lines: readonly CreateTemplateLineRepositoryAttributes[],
        options: RepositoryOptions = {}
    ): Promise<void> {
        if (lines.length === 0) {
            return;
        }
        const transaction = toSequelizeTransaction(options.transaction);
        await this.lineModel.bulkCreate(
            lines.map(({ expenseId, expenseKind, id }) => ({ expenseId, expenseKind, householdId, id, templateId })),
            { transaction }
        );
        for (const line of lines) {
            await this.createAmounts(householdId, line.id, line, options);
        }
    }

    public async findByHouseholdId(
        householdId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<Template | null> {
        const lock = toSequelizeLock(options.lock);
        const transaction = toSequelizeTransaction(options.transaction);
        const template = await this.templateModel.findOne({ lock, transaction, where: { householdId } });
        if (!isDefined(template)) {
            return null;
        }

        const lines = await this.lineModel.findAll({
            lock,
            order: [["id", "ASC"]],
            transaction,
            where: { householdId, templateId: template.id }
        });
        const lineIds = lines.map((line) => line.id);
        if (lineIds.length === 0) {
            return sequelizeToTemplateDomain({ contributions: [], lines, shares: [], template });
        }
        const shares = await this.shareModel.findAll({
            lock,
            order: [["id", "ASC"]],
            transaction,
            where: { householdId, lineId: { [Op.in]: lineIds } }
        });
        const contributions = await this.contributionModel.findAll({
            lock,
            order: [["id", "ASC"]],
            transaction,
            where: { householdId, lineId: { [Op.in]: lineIds } }
        });
        return sequelizeToTemplateDomain({ contributions, lines, shares, template });
    }

    public async softDeleteByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        await this.shareModel.destroy({ transaction, where: { householdId } });
        await this.contributionModel.destroy({ transaction, where: { householdId } });
        await this.lineModel.destroy({ transaction, where: { householdId } });
        await this.templateModel.destroy({ transaction, where: { householdId } });
    }

    public async softDeleteContributionsByIncomeIds(
        householdId: EntityId,
        incomeIds: readonly EntityId[],
        options: RepositoryOptions = {}
    ): Promise<number> {
        if (incomeIds.length === 0) {
            return 0;
        }
        return this.contributionModel.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, incomeId: { [Op.in]: [...incomeIds] } }
        });
    }

    public async softDeleteIncomeContributions(
        householdId: EntityId,
        incomeId: EntityId,
        fromOccurrenceIndex: number,
        options: RepositoryOptions = {}
    ): Promise<number> {
        return this.contributionModel.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, incomeId, occurrenceIndex: { [Op.gte]: fromOccurrenceIndex } }
        });
    }

    public async softDeleteLineByExpense(
        householdId: EntityId,
        expense: ExpenseRef,
        options: RepositoryOptions = {}
    ): Promise<boolean> {
        const transaction = toSequelizeTransaction(options.transaction);
        const lines = await this.lineModel.findAll({
            transaction,
            where: { expenseId: expense.expenseId, expenseKind: expense.expenseKind, householdId }
        });
        const lineIds = lines.map((line) => line.id);
        if (lineIds.length === 0) {
            return false;
        }
        await this.shareModel.destroy({ transaction, where: { householdId, lineId: { [Op.in]: lineIds } } });
        await this.contributionModel.destroy({ transaction, where: { householdId, lineId: { [Op.in]: lineIds } } });
        await this.lineModel.destroy({ transaction, where: { householdId, id: { [Op.in]: lineIds } } });
        return true;
    }

    public async softDeleteSharesByParticipantId(
        householdId: EntityId,
        participantId: EntityId,
        options: RepositoryOptions = {}
    ): Promise<number> {
        return this.shareModel.destroy({
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, participantId }
        });
    }

    public async syncLineAmounts(
        householdId: EntityId,
        lineId: EntityId,
        amounts: TemplateLineAmountsRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        const where = { householdId, lineId };
        const shares = await this.shareModel.findAll({ transaction, where });
        const contributions = await this.contributionModel.findAll({ transaction, where });

        const shareChanges = diffAmountRows(shares, amounts.shares, (row) => row.participantId);
        const contributionChanges = diffAmountRows(
            contributions,
            amounts.contributions,
            (row) => `${row.incomeId}#${String(row.occurrenceIndex)}`
        );

        for (const { amountCents, id } of shareChanges.updated) {
            await this.shareModel.update({ amountCents }, { transaction, where: { householdId, id } });
        }
        for (const { amountCents, id } of contributionChanges.updated) {
            await this.contributionModel.update({ amountCents }, { transaction, where: { householdId, id } });
        }
        if (shareChanges.removedIds.length > 0) {
            await this.shareModel.destroy({
                transaction,
                where: { householdId, id: { [Op.in]: shareChanges.removedIds } }
            });
        }
        if (contributionChanges.removedIds.length > 0) {
            await this.contributionModel.destroy({
                transaction,
                where: { householdId, id: { [Op.in]: contributionChanges.removedIds } }
            });
        }
        await this.createAmounts(
            householdId,
            lineId,
            { contributions: contributionChanges.created, shares: shareChanges.created },
            options
        );
    }

    public async updateVersion(
        householdId: EntityId,
        id: EntityId,
        version: number,
        options: RepositoryOptions = {}
    ): Promise<void> {
        await this.templateModel.update(
            { version },
            { transaction: toSequelizeTransaction(options.transaction), where: { householdId, id } }
        );
    }

    private async createAmounts(
        householdId: EntityId,
        lineId: EntityId,
        amounts: TemplateLineAmountsRepositoryAttributes,
        options: RepositoryOptions
    ): Promise<void> {
        const transaction = toSequelizeTransaction(options.transaction);
        if (amounts.shares.length > 0) {
            await this.shareModel.bulkCreate(
                amounts.shares.map((share) => ({ ...share, householdId, lineId })),
                { transaction }
            );
        }
        if (amounts.contributions.length > 0) {
            await this.contributionModel.bulkCreate(
                amounts.contributions.map((contribution) => ({ ...contribution, householdId, lineId })),
                { transaction }
            );
        }
    }
}
