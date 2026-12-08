import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { ConfigModule } from "../common/config/config.module";
import type { Env } from "../common/config/env.schema";
import { ENV } from "../common/config/env.token";

/**
 * The MySQL connection. Models are registered by the feature modules through `SequelizeModule.forFeature`; the
 * schema is owned by migrations, never by `sync()`.
 */
@Module({
    imports: [
        SequelizeModule.forRootAsync({
            imports: [ConfigModule],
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
                username: env.DB_USER
            }),
            inject: [ENV]
        })
    ]
})
export class DatabaseModule {}
