import { Logger } from "@nestjs/common";

import type { AfterCommitCallback } from "./database-transactions";

const logger = new Logger("DatabaseTransactions");

/**
 * Runs the after-commit callbacks of a committed transaction, in order. Each one runs in its own try/catch: a failing
 * callback is logged and never rethrown, since the write it follows is already committed.
 */
export async function runAfterCommitCallbacks(callbacks: readonly AfterCommitCallback[]): Promise<void> {
    for (const callback of callbacks) {
        try {
            await callback();
        } catch (error) {
            logger.error(
                "An after-commit callback failed; the transaction stays committed",
                error instanceof Error ? error.stack : String(error)
            );
        }
    }
}
