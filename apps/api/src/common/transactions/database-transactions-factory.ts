import type { DatabaseTransactions } from "./database-transactions";

export interface DatabaseTransactionOptions {
    /**
     * A transaction already opened by the caller. The work joins it instead of opening a new one: committing,
     * rolling back and the after-commit callbacks stay with the outer transaction.
     */
    transaction?: DatabaseTransactions;
}

/** Opens database transactions (port). */
export abstract class DatabaseTransactionsFactory {
    /**
     * Runs `work` inside a transaction: commits when it resolves, rolls back and rethrows when it rejects, and returns
     * its result. After-commit callbacks run after the commit, before this promise resolves.
     */
    public abstract spawn<T>(
        work: (transaction: DatabaseTransactions) => Promise<T>,
        options?: DatabaseTransactionOptions
    ): Promise<T>;
}
