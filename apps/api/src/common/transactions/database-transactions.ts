export type AfterCommitCallback = () => Promise<void> | void;

/**
 * A database transaction, as seen by the application layer. Services pass it to repositories; only the persistence
 * adapters know the driver transaction behind it.
 */
export abstract class DatabaseTransactions {
    /**
     * Registers a callback run once the transaction is committed, in registration order. Nothing runs if it is
     * rolled back or if the commit fails. Use it for side effects that must only happen for persisted changes, such
     * as realtime events.
     *
     * A callback that throws (or rejects) never fails the operation, whose write is already committed: the error is
     * logged and the next callback still runs.
     */
    public abstract afterCommit(callback: AfterCommitCallback): this;

    public abstract commit(): Promise<void>;

    public abstract rollback(): Promise<void>;
}
