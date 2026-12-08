import { Injectable } from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { isPropertyDefined } from "@recursyve/nice-ts-utils";
import { Sequelize } from "sequelize-typescript";

import type { DatabaseTransactions } from "../database-transactions";
import { DatabaseTransactionsFactory } from "../database-transactions-factory";
import type { DatabaseTransactionOptions } from "../database-transactions-factory";
import { SequelizeDatabaseTransactions } from "./sequelize-database-transactions";

/** {@link DatabaseTransactionsFactory} adapter opening Sequelize (MySQL) transactions. */
@Injectable()
export class SequelizeDatabaseTransactionsFactory extends DatabaseTransactionsFactory {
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

        const transaction = new SequelizeDatabaseTransactions(await this.sequelize.transaction());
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
