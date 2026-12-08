import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { isDefined } from "@recursyve/nice-ts-utils";

import { AccountDeletionChecks } from "../../../../../common/household-resources/account-deletion-checks";
import { AccountLookup } from "../../../../../common/household-resources/account-lookup";
import { RowLock } from "../../../../../common/persistence/row-lock";
import type { DatabaseTransactions } from "../../../../../common/transactions/database-transactions";
import { assertAccountUnused } from "../../domain/account-usages";
import { UnknownAccountException } from "../../domain/exceptions/unknown-account.exception";
import { FixedExpenseRepository } from "../repositories/fixed-expense.repository";
import { VariableExpenseRepository } from "../repositories/variable-expense.repository";

/**
 * The link between the expenses and the accounts they are transferred to: an expense needs an account of its
 * household, and an account cannot be deleted while an expense uses it (`ACCOUNT_IN_USE`, registered with
 * `AccountDeletionChecks`). Both sides lock what they read, so neither can slip in between.
 */
@Injectable()
export class ExpenseAccountsService implements OnModuleInit {
    constructor(
        private readonly accountLookup: AccountLookup,
        private readonly accountDeletionChecks: AccountDeletionChecks,
        private readonly fixedExpenseRepository: FixedExpenseRepository,
        private readonly variableExpenseRepository: VariableExpenseRepository
    ) {}

    /**
     * Throws `UNKNOWN_ACCOUNT` (422) unless the account belongs to the household. The account is read `FOR SHARE`: a
     * concurrent deletion of the account waits for this write, then sees the expense it wrote.
     */
    public async assertAccount(
        householdId: EntityId,
        accountId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        const account = await this.accountLookup.find(householdId, accountId, { lock: RowLock.Share, transaction });
        if (!isDefined(account)) {
            throw new UnknownAccountException();
        }
    }

    /**
     * Throws `ACCOUNT_IN_USE` (409, with the expenses) when an expense still uses the account. The expenses are read
     * `FOR SHARE`, inside the transaction deleting the account (whose row is already locked `FOR UPDATE`).
     */
    public async assertAccountDeletable(
        householdId: EntityId,
        accountId: EntityId,
        transaction: DatabaseTransactions
    ): Promise<void> {
        const options = { lock: RowLock.Share, transaction };
        const fixedExpenses = await this.fixedExpenseRepository.findAllByAccountId(householdId, accountId, options);
        const variableExpenses = await this.variableExpenseRepository.findAllByAccountId(
            householdId,
            accountId,
            options
        );
        assertAccountUnused(fixedExpenses, variableExpenses);
    }

    public onModuleInit(): void {
        this.accountDeletionChecks.register(async (householdId, accountId, transaction) =>
            this.assertAccountDeletable(householdId, accountId, transaction)
        );
    }
}
