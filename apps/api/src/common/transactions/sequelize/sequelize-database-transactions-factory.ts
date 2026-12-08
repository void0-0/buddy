import { Injectable, Logger } from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { isPropertyDefined } from "@recursyve/nice-ts-utils";
import { Sequelize } from "sequelize-typescript";

import { ConcurrentUpdateException } from "../../domain/exceptions/concurrent-update.exception";
import type { DatabaseTransactions } from "../database-transactions";
import { DatabaseTransactionsFactory } from "../database-transactions-factory";
import type { DatabaseTransactionOptions } from "../database-transactions-factory";
import { isRetryableTransactionError } from "./is-retryable-transaction-error";
import { SequelizeDatabaseTransactions } from "./sequelize-database-transactions";

/** Attempts of a unit of work that keeps losing lock conflicts (deadlock, lock wait timeout). */
export const TRANSACTION_MAX_ATTEMPTS = 3;

/** Base delay before running a unit of work again; each retry waits longer, plus a random jitter. */
const RETRY_BASE_DELAY_MS = 20;

/**
 * {@link DatabaseTransactionsFactory} adapter opening Sequelize (MySQL) transactions. A top-level unit of work that
 * loses a lock conflict (deadlock, lock wait timeout) is run again in a new transaction, up to
 * {@link TRANSACTION_MAX_ATTEMPTS} times; the after-commit callbacks of a failed attempt are dropped with it. When
 * every attempt fails that way, it throws {@link ConcurrentUpdateException} (409).
 */
@Injectable()
export class SequelizeDatabaseTransactionsFactory extends DatabaseTransactionsFactory {
    private readonly logger = new Logger(SequelizeDatabaseTransactionsFactory.name);

    constructor(@InjectConnection() private readonly sequelize: Sequelize) {
        super();
    }

    public async spawn<T>(
        work: (transaction: DatabaseTransactions) => Promise<T>,
        options: DatabaseTransactionOptions = {}
    ): Promise<T> {
        if (isPropertyDefined(options, "transaction")) {
            return work(options.transaction);
        }

        for (let attempt = 1; ; attempt++) {
            try {
                return await this.runOnce(work);
            } catch (error) {
                if (!isRetryableTransactionError(error)) {
                    throw error;
                }
                if (attempt >= TRANSACTION_MAX_ATTEMPTS) {
                    this.logger.warn(
                        `A unit of work lost a lock conflict ${attempt} times; giving up`,
                        error instanceof Error ? error.stack : String(error)
                    );
                    throw new ConcurrentUpdateException();
                }
                await this.waitBeforeRetry(attempt);
            }
        }
    }

    /** Waits before a retry; protected so tests can skip the wait. */
    protected async waitBeforeRetry(attempt: number): Promise<void> {
        const delay = RETRY_BASE_DELAY_MS * attempt + Math.floor(Math.random() * RETRY_BASE_DELAY_MS);
        await new Promise<void>((resolve) => {
            setTimeout(resolve, delay);
        });
    }

    /** Rolls back after a failure, never masking it: a rollback error (transaction already finished...) is logged. */
    private async rollbackQuietly(transaction: SequelizeDatabaseTransactions): Promise<void> {
        try {
            await transaction.rollback();
        } catch (error) {
            this.logger.debug(
                `Rollback after a failure did not run: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    }

    private async runOnce<T>(work: (transaction: DatabaseTransactions) => Promise<T>): Promise<T> {
        const transaction = new SequelizeDatabaseTransactions(await this.sequelize.transaction());
        try {
            const result = await work(transaction);
            await transaction.commit();
            return result;
        } catch (error) {
            await this.rollbackQuietly(transaction);
            throw error;
        }
    }
}
