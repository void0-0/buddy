import { DatabaseTransactions } from "./database-transactions";
import type { AfterCommitCallback } from "./database-transactions";
import { runAfterCommitCallbacks } from "./run-after-commit-callbacks";

/** In-memory {@link DatabaseTransactions} for unit tests: `commit()` runs the after-commit callbacks. */
export class MockDatabaseTransactions extends DatabaseTransactions {
    public committed = false;
    public rolledBack = false;

    private readonly callbacks: AfterCommitCallback[] = [];

    public afterCommit(callback: AfterCommitCallback): this {
        this.callbacks.push(callback);
        return this;
    }

    public async commit(): Promise<void> {
        this.committed = true;
        await runAfterCommitCallbacks(this.callbacks);
    }

    public async rollback(): Promise<void> {
        this.rolledBack = true;
        return Promise.resolve();
    }
}
