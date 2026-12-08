import type { Migration } from "./migration";

/**
 * Every migration, in the order they run. To add one, create `<yyyyMMddHHmm>-<description>.ts` in this folder,
 * exporting a {@link Migration} whose `name` is the file name without extension, and append it here.
 */
export const MIGRATIONS: readonly Migration[] = [];
