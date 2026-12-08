import type { QueryInterface } from "sequelize";

/**
 * Indexes `column` of `table` and makes it a foreign key to `referencedTable.id`, both named after the table and the
 * column (`<table>_<column>` and `<table>_<column>_fk`). Rows are only ever soft-deleted, so the key never cascades:
 * `ON DELETE RESTRICT` and `ON UPDATE RESTRICT`. The index is created first, so MySQL uses it for the key instead of
 * adding an unnamed one.
 */
export async function addIndexedForeignKey(
    context: QueryInterface,
    table: string,
    column: string,
    referencedTable: string
): Promise<void> {
    await context.addIndex(table, [column], { name: `${table}_${column}` });
    await context.addConstraint(table, {
        fields: [column],
        name: `${table}_${column}_fk`,
        onDelete: "RESTRICT",
        onUpdate: "RESTRICT",
        references: { field: "id", table: referencedTable },
        type: "foreign key"
    });
}
