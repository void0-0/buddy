import type { QueryInterface } from "sequelize";
import type { RunnableMigration } from "umzug";

/**
 * A schema migration. `up` and `down` receive the Sequelize `QueryInterface` as context. The `name` is stored in the
 * migrations table once applied: never rename or edit a migration that may already run somewhere, add a new one.
 */
export type Migration = Required<Pick<RunnableMigration<QueryInterface>, "down">> & RunnableMigration<QueryInterface>;
