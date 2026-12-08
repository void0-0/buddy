import type { CreateAccountRequest, EntityId, RealtimeAction, UpdateAccountRequest } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined, isPropertyDefined } from "@recursyve/nice-ts-utils";

import { HouseholdContextResolver } from "../../../../../common/household-context/household-context-resolver";
import { HouseholdDeletionCascade } from "../../../../../common/household-context/household-deletion-cascade";
import { AccountDeletionChecks } from "../../../../../common/household-resources/account-deletion-checks";
import { IdGenerator } from "../../../../../common/ids/id-generator";
import type { LockingRepositoryOptions } from "../../../../../common/persistence/repository-options";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { DatabaseTransactionsFactory } from "../../../../../common/transactions/database-transactions-factory";
import { RealtimeEventPublisher } from "../../../../../realtime/realtime-event-publisher";
import type { Account } from "../../domain/account.domain";
import { AccountNameAlreadyUsedException } from "../../domain/exceptions/account-name-already-used.exception";
import { AccountNotFoundException } from "../../domain/exceptions/account-not-found.exception";
import { AccountRepository } from "../repositories/account.repository";
import type { NameLookupOptions } from "../repositories/options/name-lookup.options";

/**
 * Use cases of the accounts of a household. Every write locks the household first (`lockWritable`), so it fails
 * on an archived or deleted household even if the guard checked it before. Every change is pushed to the household
 * room. Deleting a household soft-deletes its accounts; an account other modules still use cannot be deleted
 * (`AccountDeletionChecks`: the monthly budget's expenses answer `ACCOUNT_IN_USE`).
 */
@Injectable()
export class AccountsService implements OnModuleInit {
    constructor(
        private readonly accountRepository: AccountRepository,
        private readonly householdContextResolver: HouseholdContextResolver,
        private readonly householdDeletionCascade: HouseholdDeletionCascade,
        private readonly accountDeletionChecks: AccountDeletionChecks,
        private readonly transactionsFactory: DatabaseTransactionsFactory,
        private readonly realtimeEventPublisher: RealtimeEventPublisher,
        private readonly idGenerator: IdGenerator
    ) {}

    /** Adds an account. Its name must be free in the household. */
    public async create(householdId: EntityId, request: CreateAccountRequest): Promise<Account> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            await this.assertNameFree(householdId, request.name, { transaction });
            const account = await this.accountRepository.create(
                { householdId, id: this.idGenerator.generate(), name: request.name, note: request.note ?? null },
                { transaction }
            );
            this.publish("created", account, transaction);
            return account;
        });
    }

    /**
     * Soft-deletes the account, unless another module still uses it (409 `ACCOUNT_IN_USE` for expenses). The account
     * row is locked first, so a concurrent write referring to it (reading it `FOR SHARE`) either commits before (and
     * the checks see it) or sees it deleted.
     */
    public async delete(householdId: EntityId, id: EntityId): Promise<void> {
        await this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const account = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            await this.accountDeletionChecks.assertDeletable(householdId, id, transaction);
            await this.accountRepository.softDelete(householdId, id, { transaction });
            this.publish("deleted", account, transaction);
        });
    }

    public async get(householdId: EntityId, id: EntityId): Promise<Account> {
        return this.findOrThrow(householdId, id);
    }

    /** The household's accounts, by name. */
    public async list(householdId: EntityId): Promise<Account[]> {
        return this.accountRepository.findAllByHouseholdId(householdId);
    }

    public onModuleInit(): void {
        this.householdDeletionCascade.register(async (householdId, transaction) =>
            this.accountRepository.softDeleteByHouseholdId(householdId, { transaction })
        );
    }

    /** Changes the name or the note of an account; only the given fields change (`note: null` clears the note). */
    public async update(householdId: EntityId, id: EntityId, request: UpdateAccountRequest): Promise<Account> {
        return this.transactionsFactory.spawn(async (transaction) => {
            await this.householdContextResolver.lockWritable(householdId, transaction);
            const account = await this.findOrThrow(householdId, id, { lock: RowLock.Update, transaction });
            if (isPropertyDefined(request, "name")) {
                await this.assertNameFree(householdId, request.name, { excludeId: id, transaction });
                account.name = request.name;
            }
            // `null` clears the note: only a missing note keeps the current one.
            account.note = request.note === undefined ? account.note : request.note;
            await this.accountRepository.update(
                householdId,
                id,
                { name: account.name, note: account.note },
                { transaction }
            );
            this.publish("updated", account, transaction);
            return account;
        });
    }

    private async assertNameFree(householdId: EntityId, name: string, options: NameLookupOptions): Promise<void> {
        if (await this.accountRepository.existsWithName(householdId, name, options)) {
            throw new AccountNameAlreadyUsedException();
        }
    }

    private async findOrThrow(
        householdId: EntityId,
        id: EntityId,
        options?: LockingRepositoryOptions
    ): Promise<Account> {
        const account = await this.accountRepository.findById(householdId, id, options);
        if (!isDefined(account)) {
            throw new AccountNotFoundException();
        }
        return account;
    }

    private publish(action: RealtimeAction, account: Account, transaction: DatabaseTransactions): void {
        this.realtimeEventPublisher.publish(
            { action, entity: "account", householdId: account.householdId, id: account.id },
            transaction
        );
    }
}
