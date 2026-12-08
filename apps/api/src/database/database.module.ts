import { Global, Module } from "@nestjs/common";
import { getConnectionToken, SequelizeModule } from "@nestjs/sequelize";
import type { Sequelize } from "sequelize-typescript";
import { SequelizeStorage } from "umzug";

import type { Env } from "../common/config/env.schema";
import { ENV } from "../common/config/env.token";
import { DatabaseTransactionsFactory } from "../common/transactions/database-transactions-factory";
import { SequelizeDatabaseTransactionsFactory } from "../common/transactions/sequelize/sequelize-database-transactions-factory";
import { MIGRATION_STORAGE, MIGRATIONS_TOKEN } from "./database.tokens";
import { MigrationRunner } from "./migration-runner";
import { MIGRATIONS } from "./migrations";

/** Table recording the applied migrations (lowercase snake_case, like every table). */
export const MIGRATIONS_TABLE = "sequelize_meta";

/**
 * The MySQL connection, the migrations applied at boot and the transactions factory. Models are registered by the
 * feature modules through `SequelizeModule.forFeature`; the schema is owned by migrations, never by `sync()`.
 */
@Global()
@Module({
    imports: [
        SequelizeModule.forRootAsync({
            useFactory: (env: Env) => ({
                autoLoadModels: true,
                database: env.DB_NAME,
                dialect: "mysql",
                dialectOptions: { allowPublicKeyRetrieval: env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL },
                host: env.DB_HOST,
                logging: false,
                password: env.DB_PASSWORD,
                port: env.DB_PORT,
                synchronize: false,
                // Store and read DATETIME columns as UTC; calendar logic uses TZDate in the configured TZ.
                timezone: "+00:00",
                username: env.DB_USER
            }),
            inject: [ENV]
        })
    ],
    providers: [
        MigrationRunner,
        { provide: DatabaseTransactionsFactory, useClass: SequelizeDatabaseTransactionsFactory },
        { provide: MIGRATIONS_TOKEN, useValue: MIGRATIONS },
        {
            provide: MIGRATION_STORAGE,
            useFactory: (sequelize: Sequelize) => new SequelizeStorage({ sequelize, tableName: MIGRATIONS_TABLE }),
            inject: [getConnectionToken()]
        }
    ],
    exports: [DatabaseTransactionsFactory]
})
export class DatabaseModule {}
