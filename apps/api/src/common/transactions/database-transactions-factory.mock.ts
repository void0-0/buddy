import { isPropertyDefined } from "@recursyve/nice-ts-utils";

import type { DatabaseTransactions } from "./database-transactions";
import { DatabaseTransactionsFactory } from "./database-transactions-factory";
import type { DatabaseTransactionOptions } from "./database-transactions-factory";
import { MockDatabaseTransactions } from "./database-transactions.mock";

/**
 * In-memory {@link DatabaseTransactionsFactory} for unit tests. It behaves like the real factory (commit, rollback,
 * joining, after-commit callbacks) and keeps every transaction it opened in `spawned`.
 */
export class MockDatabaseTransactionsFactory extends DatabaseTransactionsFactory {
    public readonly spawned: MockDatabaseTransactions[] = [];

    public async spawn<T>(
        work: (transaction: DatabaseTransactions) => Promise<T>,
        options: DatabaseTransactionOptions = {}
    ): Promise<T> {
        if (isPropertyDefined(options, "transaction")) {
            return work(options.transaction);
        }

        const transaction = new MockDatabaseTransactions();
        this.spawned.push(transaction);
        let result: T;
        try {
            result = await work(transaction);
        } catch (error) {
            await transaction.rollback();
            throw error;
        }

        await transaction.commit();
        return result;
    }
}
