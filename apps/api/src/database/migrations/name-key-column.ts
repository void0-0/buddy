import type { QueryInterface } from "sequelize";

/**
 * Adds the `name_key` generated column and its unique index to a household-scoped table, so a name is unique within
 * a household, case-insensitively, among the rows that are not soft-deleted: `name_key` is the lowercased name, or
 * `NULL` once the row is deleted (NULLs never collide in a unique index).
 */
export async function addNameKeyColumn(context: QueryInterface, table: string): Promise<void> {
    await context.sequelize.query(
        `ALTER TABLE \`${table}\` ` +
            "ADD COLUMN `name_key` VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin " +
            "GENERATED ALWAYS AS (IF(`deleted_at` IS NULL, LOWER(`name`), NULL)) VIRTUAL AFTER `name`, " +
            `ADD UNIQUE INDEX \`${table}_household_id_name_key\` (\`household_id\`, \`name_key\`)`
    );
}
