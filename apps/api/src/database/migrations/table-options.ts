import type { QueryInterfaceCreateTableOptions } from "sequelize";

/** Charset and collation every table is created with. */
export const TABLE_OPTIONS: QueryInterfaceCreateTableOptions = {
    charset: "utf8mb4",
    collate: "utf8mb4_0900_ai_ci"
};
