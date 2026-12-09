import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import type { ModelAttributeColumnOptions, QueryInterface } from "sequelize";
import { Model, Sequelize } from "sequelize-typescript";
import type { ModelCtor } from "sequelize-typescript";
import { describe, expect, it } from "vitest";

import { CommonColumnsModel } from "../common/persistence/sequelize/common-columns.model";
import { MIGRATIONS_TABLE } from "./database.module";
import { COMMON_COLUMN_NAMES, commonColumns } from "./migrations/common-columns";
import { MIGRATIONS } from "./migrations/index";

const SOURCE_ROOT = join(__dirname, "..");

/** Every table name: lowercase snake_case (`fixed_expenses`, `sequelize_meta`). */
const TABLE_NAME_PATTERN = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/u;

/** The parts of a column definition the common columns fix: SQL type, nullability, primary key. */
interface ColumnShape {
    allowNull: boolean | undefined;
    primaryKey: boolean | undefined;
    type: string;
}

interface CreatedTable {
    columns: Record<string, ModelAttributeColumnOptions>;
    table: string;
}

/** What a migration run did, recorded by a fake query interface. */
interface MigrationRun {
    queries: string[];
    tables: CreatedTable[];
}

/** A Sequelize instance for the MySQL dialect, never connected: it initializes the models and resolves SQL types. */
const sequelize = new Sequelize({ dialect: "mysql", logging: false });

interface Setup {
    models: ModelCtor[];
    run: MigrationRun;
}

function columnShape(
    column: Pick<ModelAttributeColumnOptions, "allowNull" | "primaryKey" | "type"> | undefined
): ColumnShape {
    return {
        allowNull: column?.allowNull,
        primaryKey: column?.primaryKey === true ? true : undefined,
        type: toMySqlType(column?.type)
    };
}

function expectedShapes(): Record<string, ColumnShape> {
    return Object.fromEntries(Object.entries(commonColumns()).map(([name, column]) => [name, columnShape(column)]));
}

function isModelClass(value: unknown): value is ModelCtor {
    return typeof value === "function" && value.prototype instanceof Model;
}

async function loadModels(): Promise<ModelCtor[]> {
    const modules = await Promise.all(
        modelFiles(SOURCE_ROOT).map(async (path) => import(path) as Promise<Record<string, unknown>>)
    );
    return modules.flatMap((exports) => Object.values(exports).filter(isModelClass));
}

/** Every `*.model.ts` file of the API sources. */
function modelFiles(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            return modelFiles(path);
        }
        return entry.name.endsWith(".model.ts") && !entry.name.startsWith("common-columns") ? [path] : [];
    });
}

/** Runs every migration against a recording query interface. */
async function runMigrations(): Promise<MigrationRun> {
    const run: MigrationRun = { queries: [], tables: [] };
    const context = {
        addConstraint: async () => Promise.resolve(),
        addIndex: async () => Promise.resolve(),
        createTable: async (table: string, columns: Record<string, ModelAttributeColumnOptions>) => {
            run.tables.push({ columns, table });
            return Promise.resolve();
        },
        sequelize: {
            query: async (sql: string) => {
                run.queries.push(sql);
                return Promise.resolve([]);
            },
            transaction: async (work: (transaction: object) => Promise<unknown>) => work({})
        }
    } as unknown as QueryInterface;
    for (const migration of MIGRATIONS) {
        await migration.up({ context, name: migration.name });
    }
    return run;
}

/** The MySQL SQL of a data type (`DATETIME(3)`, `CHAR(36) BINARY`...), through the dialect Sequelize uses. */
function toMySqlType(type: unknown): string {
    // `normalizeDataType` is public in Sequelize 6 but missing from its type definitions.
    const dialect = sequelize as unknown as { normalizeDataType: (dataType: unknown) => unknown };
    return String(dialect.normalizeDataType(type));
}

let setupOnce: Promise<Setup> | undefined;

/** Runs the migrations and loads the models once for every test of the file. */
async function setup(): Promise<Setup> {
    setupOnce ??= (async (): Promise<Setup> => {
        const models = await loadModels();
        // Initializes the models (no connection is opened) so their attributes can be read.
        sequelize.addModels(models);
        return { models, run: await runMigrations() };
    })();
    return setupOnce;
}

describe("common columns", () => {
    it("are created, exactly as commonColumns() defines them, by every migration's createTable", async () => {
        expect.hasAssertions();

        const { run } = await setup();

        expect(run.tables.length).toBeGreaterThan(0);

        for (const { columns, table } of run.tables) {
            const shapes = Object.fromEntries(COMMON_COLUMN_NAMES.map((name) => [name, columnShape(columns[name])]));

            expect({ shapes, table }).toStrictEqual({ shapes: expectedShapes(), table });
        }
    });

    it("cannot be skipped by a raw CREATE TABLE", async () => {
        expect.hasAssertions();

        const { run } = await setup();

        expect(run.queries.filter((sql) => /\bCREATE\s+TABLE\b/iu.test(sql))).toStrictEqual([]);
    });

    it("are declared by every model, which extends CommonColumnsModel with snake_case columns and soft delete", async () => {
        expect.hasAssertions();

        const { models } = await setup();

        expect(models.length).toBeGreaterThan(0);

        for (const model of models) {
            const attributes = Object.values(model.getAttributes());
            const shapes = Object.fromEntries(
                COMMON_COLUMN_NAMES.map((name) => [
                    name,
                    columnShape(attributes.find((attribute) => attribute.field === name))
                ])
            );

            expect({
                extendsBase: model.prototype instanceof CommonColumnsModel,
                model: model.name,
                paranoid: model.options.paranoid,
                shapes
            }).toStrictEqual({ extendsBase: true, model: model.name, paranoid: true, shapes: expectedShapes() });
        }
    });

    it("are DATETIME(3) timestamps and a CHAR(36) id", () => {
        expect.hasAssertions();
        expect(Object.values(expectedShapes()).map(({ type }) => type)).toStrictEqual([
            "DATETIME(3)",
            "DATETIME(3)",
            "DATETIME(3)",
            "CHAR(36) BINARY",
            "DATETIME(3)"
        ]);
    });

    it("cover the same tables in the models and in the migrations", async () => {
        expect.hasAssertions();

        const { models, run } = await setup();

        const modelTables = models.map((model) => model.tableName).toSorted();
        const migrationTables = run.tables.map(({ table }) => table).toSorted();

        expect(modelTables).toStrictEqual(migrationTables);
    });

    it("find the models of every module", () => {
        expect.hasAssertions();

        const files = modelFiles(SOURCE_ROOT).map((path) => relative(SOURCE_ROOT, path));

        expect(files).toStrictEqual(
            expect.arrayContaining([
                "modules/core/households/infrastructure/sequelize/models/household.model.ts",
                "modules/core/settings/infrastructure/sequelize/models/setting.model.ts",
                "modules/household/accounts/infrastructure/sequelize/models/account.model.ts",
                "modules/household/participants/infrastructure/sequelize/models/participant.model.ts",
                "modules/monthly-budget/incomes/infrastructure/sequelize/models/income.model.ts",
                "modules/monthly-budget/expenses/infrastructure/sequelize/models/fixed-expense.model.ts",
                "modules/monthly-budget/expenses/infrastructure/sequelize/models/variable-expense.model.ts",
                "modules/monthly-budget/template/infrastructure/sequelize/models/template.model.ts",
                "modules/monthly-budget/template/infrastructure/sequelize/models/template-line.model.ts",
                "modules/monthly-budget/template/infrastructure/sequelize/models/template-share.model.ts",
                "modules/monthly-budget/template/infrastructure/sequelize/models/template-contribution.model.ts",
                "modules/monthly-budget/budget-months/infrastructure/sequelize/models/budget-month.model.ts",
                "modules/monthly-budget/budget-months/infrastructure/sequelize/models/budget-month-paycheck.model.ts",
                "modules/monthly-budget/budget-months/infrastructure/sequelize/models/budget-month-line.model.ts"
            ])
        );
    });
});

describe("table names", () => {
    it("are lowercase snake_case in every migration's createTable", async () => {
        expect.hasAssertions();

        const { run } = await setup();
        const invalid = run.tables.map(({ table }) => table).filter((table) => !TABLE_NAME_PATTERN.test(table));

        expect(invalid).toStrictEqual([]);
    });

    it("are lowercase snake_case in every model", async () => {
        expect.hasAssertions();

        const { models } = await setup();
        const invalid = models.map((model) => model.tableName).filter((table) => !TABLE_NAME_PATTERN.test(table));

        expect(invalid).toStrictEqual([]);
    });

    it("include the migrations table", () => {
        expect.hasAssertions();
        expect(MIGRATIONS_TABLE).toMatch(TABLE_NAME_PATTERN);
    });

    it.each(["fixedExpenses", "Fixed_expenses", "fixed-expenses", "fixed__expenses", "_fixed", "fixed_", "1fixed"])(
        "refuse %s",
        (name) => {
            expect.hasAssertions();
            expect(name).not.toMatch(TABLE_NAME_PATTERN);
        }
    );
});
