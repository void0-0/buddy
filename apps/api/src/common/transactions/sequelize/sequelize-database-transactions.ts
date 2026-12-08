import type { Transaction } from "sequelize";

import { DatabaseTransactions } from "../database-transactions";
import type { AfterCommitCallback } from "../database-transactions";
import { runAfterCommitCallbacks } from "../run-after-commit-callbacks";

/**
 * {@link DatabaseTransactions} adapter wrapping a Sequelize transaction. The after-commit callbacks are kept here
 * rather than in Sequelize's `afterCommit` hooks, which Sequelize 6 also runs when the COMMIT fails.
 */
export class SequelizeDatabaseTransactions extends DatabaseTransactions {
    private readonly callbacks: AfterCommitCallback[] = [];

    constructor(public readonly transaction: Transaction) {
        super();
    }

    public afterCommit(callback: AfterCommitCallback): this {
        this.callbacks.push(callback);
        return this;
    }

    public async commit(): Promise<void> {
        await this.transaction.commit();
        await runAfterCommitCallbacks(this.callbacks);
    }

    public async rollback(): Promise<void> {
        await this.transaction.rollback();
    }
}
