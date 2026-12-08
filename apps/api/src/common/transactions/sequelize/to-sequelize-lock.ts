import { isDefined } from "@recursyve/nice-ts-utils";
import { Transaction } from "sequelize";
import type { LOCK } from "sequelize";

import { RowLock } from "../../persistence/row-lock";

/** The Sequelize `lock` option of a locking read. */
export function toSequelizeLock(lock: RowLock | undefined): LOCK | undefined {
    if (!isDefined(lock)) {
        return undefined;
    }
    return lock === RowLock.Share ? Transaction.LOCK.SHARE : Transaction.LOCK.UPDATE;
}
