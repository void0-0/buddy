import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { HouseholdAccess } from "../../../../../common/household-context/household-context";
import type { HouseholdContext } from "../../../../../common/household-context/household-context";
import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { HouseholdNotFoundException } from "../../domain/exceptions/household-not-found.exception";
import { HouseholdSetupRequiredException } from "../../domain/exceptions/household-setup-required.exception";
import type { Household } from "../../domain/household.domain";
import { HouseholdRepository } from "../repositories/household.repository";

/**
 * {@link HouseholdContextResolver} adapter, and the household lookup of the households use cases. Used through the
 * port by the `HouseholdContextGuard` of every household-scoped route and by the write use cases of every module.
 */
@Injectable()
export class HouseholdContextService extends HouseholdContextResolver {
    constructor(private readonly householdRepository: HouseholdRepository) {
        super();
    }

    public async assertSetupDone(): Promise<void> {
        if ((await this.householdRepository.count()) === 0) {
            throw new HouseholdSetupRequiredException();
        }
    }

    /**
     * The household with this id. Throws {@link HouseholdSetupRequiredException} while no household exists at all,
     * and {@link HouseholdNotFoundException} when this one does not exist.
     */
    public async findOrThrow(id: EntityId, options: LockingRepositoryOptions = {}): Promise<Household> {
        const household = await this.householdRepository.findById(id, options);
        if (isDefined(household)) {
            return household;
        }

        const householdCount = await this.householdRepository.count({ transaction: options.transaction });
        if (householdCount === 0) {
            throw new HouseholdSetupRequiredException();
        }
        throw new HouseholdNotFoundException();
    }

    public async lockWritable(householdId: EntityId, transaction: DatabaseTransactions): Promise<void> {
        const household = await this.findOrThrow(householdId, { lock: RowLock.Share, transaction });
        household.assertWritable();
    }

    public async resolve(householdId: EntityId, access: HouseholdAccess): Promise<HouseholdContext> {
        const household = await this.findOrThrow(householdId);
        if (access === HouseholdAccess.Write) {
            household.assertWritable();
        }
        return { archived: household.isArchived(), id: household.id };
    }
}
