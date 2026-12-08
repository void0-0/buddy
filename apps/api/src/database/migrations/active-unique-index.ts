import type { QueryInterface } from "sequelize";

/**
 * Makes `columns` unique within `scopeColumn` among the rows of `table` that are not soft-deleted: adds the generated
 * column `active_<scopeColumn>` (the scope column, or `NULL` once the row is deleted; NULLs never collide in a unique
 * index) and the unique index `indexName` on it and `columns`. `scopeColumn` holds an entity id (UUID).
 */
export async function addActiveUniqueIndex(
    context: QueryInterface,
    table: string,
    scopeColumn: string,
    columns: readonly string[],
    indexName: string
): Promise<void> {
    const activeColumn = `active_${scopeColumn}`;
    const indexed = [activeColumn, ...columns].map((column) => `\`${column}\``).join(", ");
    await context.sequelize.query(
        `ALTER TABLE \`${table}\` ` +
            `ADD COLUMN \`${activeColumn}\` CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin ` +
            `GENERATED ALWAYS AS (IF(\`deleted_at\` IS NULL, \`${scopeColumn}\`, NULL)) VIRTUAL, ` +
            `ADD UNIQUE INDEX \`${indexName}\` (${indexed})`
    );
}
