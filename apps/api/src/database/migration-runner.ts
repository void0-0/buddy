import { Inject, Injectable, Logger } from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { Sequelize } from "sequelize-typescript";
import { Umzug } from "umzug";
import type { UmzugStorage } from "umzug";

import type { Env } from "../common/config/env.schema";
import { ENV } from "../common/config/env.token";
import { MIGRATION_STORAGE, MIGRATIONS_TOKEN } from "./database.tokens";
import type { Migration } from "./migrations/migration";

/**
 * Applies the pending migrations when the application starts, before it accepts requests, unless
 * `DB_MIGRATE_ON_START=false`. A failing migration stops the boot.
 */
@Injectable()
export class MigrationRunner implements OnModuleInit {
    private readonly logger = new Logger(MigrationRunner.name);

    constructor(
        @InjectConnection() private readonly sequelize: Sequelize,
        @Inject(ENV) private readonly env: Pick<Env, "DB_MIGRATE_ON_START">,
        @Inject(MIGRATIONS_TOKEN) private readonly migrations: readonly Migration[],
        @Inject(MIGRATION_STORAGE) private readonly storage: UmzugStorage
    ) {}

    /** Applies the pending migrations, in order, and returns their names. */
    public async migrate(): Promise<string[]> {
        const umzug = new Umzug({
            context: this.sequelize.getQueryInterface(),
            logger: undefined,
            migrations: [...this.migrations],
            storage: this.storage
        });

        const applied = await umzug.up();
        const names = applied.map((migration) => migration.name);
        this.logger.log(
            names.length === 0 ? "Database schema is up to date" : `Applied migrations: ${names.join(", ")}`
        );

        return names;
    }

    public async onModuleInit(): Promise<void> {
        if (!this.env.DB_MIGRATE_ON_START) {
            this.logger.log("DB_MIGRATE_ON_START=false: pending migrations are not applied");
            return;
        }

        await this.migrate();
    }
}
