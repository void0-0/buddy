import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { AccountLookup } from "../../../../../common/household-resources/account-lookup";
import type { AccountReference } from "../../../../../common/household-resources/household-resource-references";
import type { LockingRepositoryOptions, RepositoryOptions } from "../../../../../common/persistence/repository-options";
import { AccountRepository } from "../../application/repositories/account.repository";
import type { Account } from "../../domain/account.domain";

/** {@link AccountLookup} adapter on the accounts repository: what other modules may read of an account. */
@Injectable()
export class AccountRepositoryLookup extends AccountLookup {
    constructor(private readonly accountRepository: AccountRepository) {
        super();
    }

    public async find(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<AccountReference | null> {
        const account = await this.accountRepository.findById(householdId, id, options);
        return isDefined(account) ? toReference(account) : null;
    }

    public async list(householdId: EntityId, options?: RepositoryOptions): Promise<AccountReference[]> {
        const accounts = await this.accountRepository.findAllByHouseholdId(householdId, options);
        return accounts.map(toReference);
    }
}

function toReference(account: Account): AccountReference {
    return { id: account.id, name: account.name };
}
