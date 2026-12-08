import type { DatabaseTransactions } from "../transactions/database-transactions";
import type { RowLock } from "./row-lock";

/** Options of a read that can lock the rows it returns until the end of its transaction. */
export interface LockingRepositoryOptions extends RepositoryOptions {
    /** Locks the rows read (`FOR SHARE` or `FOR UPDATE`). Requires a transaction. */
    lock?: RowLock;
}

/** Options every repository method accepts: the transaction the query joins, if any. */
export interface RepositoryOptions {
    transaction?: DatabaseTransactions;
}
