import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { isDefined, isPropertyDefined } from "@recursyve/nice-ts-utils";
import { col, fn, Op, where } from "sequelize";

import type {
    LockingRepositoryOptions,
    RepositoryOptions
} from "../../../../../../common/persistence/repository-options";
import { isUniqueIndexViolation } from "../../../../../../common/persistence/sequelize/is-unique-index-violation";
import { toSequelizeLock } from "../../../../../../common/transactions/sequelize/to-sequelize-lock";
import { toSequelizeTransaction } from "../../../../../../common/transactions/sequelize/to-sequelize-transaction";
import { AccountRepository } from "../../../application/repositories/account.repository";
import type { CreateAccountRepositoryAttributes } from "../../../application/repositories/attributes/create-account.repository-attributes";
import type { UpdateAccountRepositoryAttributes } from "../../../application/repositories/attributes/update-account.repository-attributes";
import type { NameLookupOptions } from "../../../application/repositories/options/name-lookup.options";
import type { Account } from "../../../domain/account.domain";
import { AccountNameAlreadyUsedException } from "../../../domain/exceptions/account-name-already-used.exception";
import { sequelizeToAccountDomain } from "../mappers/sequelize-to-account-domain.mapper";
import { SequelizeAccount } from "../models/account.model";

/** {@link AccountRepository} adapter on the `accounts` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeAccountRepository extends AccountRepository {
    constructor(@InjectModel(SequelizeAccount) private readonly model: typeof SequelizeAccount) {
        super();
    }

    public async create(
        attributes: CreateAccountRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<Account> {
        try {
            const created = await this.model.create(
                { ...attributes },
                { transaction: toSequelizeTransaction(options.transaction) }
            );
            return sequelizeToAccountDomain(created);
        } catch (error) {
            throw toNameAlreadyUsed(error);
        }
    }

    public async existsWithName(
        householdId: EntityId,
        name: string,
        options: NameLookupOptions = {}
    ): Promise<boolean> {
        const excluded = isPropertyDefined(options, "excludeId") ? { id: { [Op.ne]: options.excludeId } } : {};
        const count = await this.model.count({
            transaction: toSequelizeTransaction(options.transaction),
            where: { ...excluded, householdId, [Op.and]: [where(col("name_key"), Op.eq, fn("LOWER", name))] }
        });
        return count > 0;
    }

    public async findAllByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<Account[]> {
        const rows = await this.model.findAll({
            order: [
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return rows.map(sequelizeToAccountDomain);
    }

    public async findById(
        householdId: EntityId,
        id: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<Account | null> {
        const row = await this.model.findOne({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
        return isDefined(row) ? sequelizeToAccountDomain(row) : null;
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
        attributes: UpdateAccountRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<void> {
        try {
            await this.model.update(attributes, {
                transaction: toSequelizeTransaction(options.transaction),
                where: { householdId, id }
            });
        } catch (error) {
            throw toNameAlreadyUsed(error);
        }
    }
}

/** Unique index keeping names unique within a household (migration helper `addNameKeyColumn`). */
const NAME_KEY_INDEX = "accounts_household_id_name_key";

/** The unique `name_key` index refused the name (a concurrent write took it): a domain conflict. */
function toNameAlreadyUsed(error: unknown): unknown {
    return isUniqueIndexViolation(error, NAME_KEY_INDEX) ? new AccountNameAlreadyUsedException() : error;
}
