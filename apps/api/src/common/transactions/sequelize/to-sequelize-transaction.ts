import { isDefined } from "@recursyve/nice-ts-utils";
import type { Transaction } from "sequelize";

import type { DatabaseTransactions } from "../database-transactions";
import { SequelizeDatabaseTransactions } from "./sequelize-database-transactions";

/**
 * The Sequelize transaction behind a {@link DatabaseTransactions}, for the `transaction` option of a Sequelize query.
 * Returns `undefined` when there is none, and throws when the transaction comes from another adapter.
 */
export function toSequelizeTransaction(transaction: DatabaseTransactions | undefined): Transaction | undefined {
    if (!isDefined(transaction)) {
        return undefined;
    }

    if (!(transaction instanceof SequelizeDatabaseTransactions)) {
        throw new TypeError("Expected a transaction opened by the Sequelize transactions factory");
    }

    return transaction.transaction;
}
