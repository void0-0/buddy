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
import type { CreateParticipantRepositoryAttributes } from "../../../application/repositories/attributes/create-participant.repository-attributes";
import type { UpdateParticipantRepositoryAttributes } from "../../../application/repositories/attributes/update-participant.repository-attributes";
import type { NameLookupOptions } from "../../../application/repositories/options/name-lookup.options";
import { ParticipantRepository } from "../../../application/repositories/participant.repository";
import { ParticipantNameAlreadyUsedException } from "../../../domain/exceptions/participant-name-already-used.exception";
import type { Participant } from "../../../domain/participant.domain";
import { sequelizeToParticipantDomain } from "../mappers/sequelize-to-participant-domain.mapper";
import { SequelizeParticipant } from "../models/participant.model";

/** {@link ParticipantRepository} adapter on the `participants` table (paranoid: soft-deleted rows are filtered out). */
@Injectable()
export class SequelizeParticipantRepository extends ParticipantRepository {
    constructor(@InjectModel(SequelizeParticipant) private readonly model: typeof SequelizeParticipant) {
        super();
    }

    public async create(
        attributes: CreateParticipantRepositoryAttributes,
        options: RepositoryOptions = {}
    ): Promise<Participant> {
        try {
            const created = await this.model.create(
                { ...attributes },
                { transaction: toSequelizeTransaction(options.transaction) }
            );
            return sequelizeToParticipantDomain(created);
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

    public async findAllByHouseholdId(householdId: EntityId, options: RepositoryOptions = {}): Promise<Participant[]> {
        const rows = await this.model.findAll({
            order: [
                ["sortOrder", "ASC"],
                ["name", "ASC"],
                ["id", "ASC"]
            ],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return rows.map(sequelizeToParticipantDomain);
    }

    public async findById(
        householdId: EntityId,
        id: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<Participant | null> {
        const row = await this.model.findOne({
            lock: toSequelizeLock(options.lock),
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId, id }
        });
        return isDefined(row) ? sequelizeToParticipantDomain(row) : null;
    }

    public async findLastSortOrder(
        householdId: EntityId,
        options: LockingRepositoryOptions = {}
    ): Promise<number | null> {
        const last = await this.model.findOne({
            attributes: ["id", "sortOrder"],
            lock: toSequelizeLock(options.lock),
            order: [["sortOrder", "DESC"]],
            transaction: toSequelizeTransaction(options.transaction),
            where: { householdId }
        });
        return last?.sortOrder ?? null;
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
        attributes: UpdateParticipantRepositoryAttributes,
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
const NAME_KEY_INDEX = "participants_household_id_name_key";

/** The unique `name_key` index refused the name (a concurrent write took it): a domain conflict. */
function toNameAlreadyUsed(error: unknown): unknown {
    return isUniqueIndexViolation(error, NAME_KEY_INDEX) ? new ParticipantNameAlreadyUsedException() : error;
}
