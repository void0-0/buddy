/** Injection token of the migrations run at boot (`readonly Migration[]`). */
export const MIGRATIONS_TOKEN = Symbol("MIGRATIONS");

/** Injection token of the Umzug storage that records the applied migrations (`UmzugStorage`). */
export const MIGRATION_STORAGE = Symbol("MIGRATION_STORAGE");
