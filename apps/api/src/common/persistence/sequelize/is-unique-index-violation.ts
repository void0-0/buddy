import { UniqueConstraintError } from "sequelize";

/**
 * Whether `error` is MySQL refusing a duplicate in the unique index `indexName`. Sequelize reports an index it does
 * not know as a field named after the index; the driver message names it too.
 */
export function isUniqueIndexViolation(error: unknown, indexName: string): boolean {
    if (!(error instanceof UniqueConstraintError)) {
        return false;
    }
    return Object.keys(error.fields).includes(indexName) || error.parent.message.includes(indexName);
}
