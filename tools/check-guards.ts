/**
 * Project guards the lint cannot express: `bun run check:guards`. CI runs them on every pull request and release; each
 * failure names the rule and the offending file so it can be fixed without reading this script.
 *
 * Files are listed with git (tracked plus untracked, ignored excluded), so build outputs and dependencies are never
 * scanned, and a new file is checked before it is committed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

const SOURCE_FILE = /\.(?:ts|mts|cts|js|mjs|cjs|html)$/u;
const APP_SOURCES = /^apps\/[^/]+\/src\//u;
const APP_AND_PACKAGE_SOURCES = /^(?:apps|packages)\/[^/]+\/src\//u;
const PACKAGE_JSON = /(?:^|\/)package\.json$/u;

const FORBIDDEN_VALIDATION_PACKAGES = ["class-validator", "zod"] as const;
const FORBIDDEN_DATE_PACKAGES = ["dayjs", "moment", "luxon"] as const;
const BUDGET_CORE_FORBIDDEN_IMPORTS =
    /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["'](?:@nestjs\/|@angular\/|sequelize(?:["'/]|-))/u;

interface Guard {
    /** Returns one message per violation; an empty list means the guard passes. */
    readonly check: (files: readonly string[]) => string[];
    readonly name: string;
}

interface PackageJson {
    readonly dependencies?: Readonly<Record<string, string>>;
    readonly devDependencies?: Readonly<Record<string, string>>;
    readonly optionalDependencies?: Readonly<Record<string, string>>;
    readonly peerDependencies?: Readonly<Record<string, string>>;
}

function directDependencies(file: string): string[] {
    const manifest = JSON.parse(read(file)) as PackageJson;
    return [
        manifest.dependencies,
        manifest.devDependencies,
        manifest.optionalDependencies,
        manifest.peerDependencies
    ].flatMap((dependencies) => Object.keys(dependencies ?? {}));
}

/** Direct dependencies and imports of the forbidden packages, in every manifest and every app or package source. */
function forbiddenPackages(files: readonly string[], packages: readonly string[]): string[] {
    const importPattern = new RegExp(
        String.raw`(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["'](?:${packages.join("|")})(?:["'/])`,
        "u"
    );
    const inManifests = files
        .filter((file) => PACKAGE_JSON.test(file))
        .flatMap((file) =>
            directDependencies(file)
                .filter((dependency) => packages.includes(dependency))
                .map((dependency) => `${file}: depends on ${dependency}`)
        );
    const inSources = files
        .filter((file) => APP_AND_PACKAGE_SOURCES.test(file) && SOURCE_FILE.test(file))
        .flatMap((file) => matchingLines(file, importPattern));
    return [...inManifests, ...inSources];
}

function listFiles(): string[] {
    const result = Bun.spawnSync(["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
        cwd: ROOT
    });
    if (result.exitCode !== 0) {
        throw new Error(`git ls-files failed: ${result.stderr.toString()}`);
    }
    return result.stdout
        .toString()
        .split("\0")
        .filter((file) => file.length > 0);
}

/** Lines of `file` matching `pattern`, as `file:line: text`. */
function matchingLines(file: string, pattern: RegExp): string[] {
    return read(file)
        .split("\n")
        .flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : []));
}

function read(file: string): string {
    return readFileSync(join(ROOT, file), "utf8");
}

/** Every key path of a Transloco translation file, nested objects flattened with dots. */
function translationKeys(value: unknown, prefix = ""): string[] {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return [prefix];
    }
    return Object.entries(value).flatMap(([key, child]) =>
        translationKeys(child, prefix.length > 0 ? `${prefix}.${key}` : key)
    );
}

const guards: readonly Guard[] = [
    {
        check: (files) =>
            files
                .filter((file) => /(?:^|\/)\.env(?:\.|$)/u.test(file) && !file.endsWith(".env.example"))
                .map((file) => `${file}: only .env.example files may be versioned; remove it and use placeholders`),
        name: "No versioned .env file"
    },
    {
        check: (files) =>
            files
                .filter((file) => APP_SOURCES.test(file) && SOURCE_FILE.test(file))
                .flatMap((file) => matchingLines(file, /\bconsole\.log\s*\(/u))
                .map(
                    (line) => `${line}\n    use the NestJS Logger in the API; the web app does not log to the console`
                ),
        name: "No console.log in apps/*/src"
    },
    {
        check: (files) => {
            const sources = files
                .filter((file) => file.startsWith("packages/budget-core/src/") && SOURCE_FILE.test(file))
                .flatMap((file) => matchingLines(file, BUDGET_CORE_FORBIDDEN_IMPORTS));
            const manifest = directDependencies("packages/budget-core/package.json")
                .filter((dependency) => /^(?:@nestjs\/|@angular\/|sequelize)/u.test(dependency))
                .map((dependency) => `packages/budget-core/package.json: depends on ${dependency}`);
            return [...sources, ...manifest].map(
                (violation) => `${violation}\n    budget-core is pure TypeScript: no @nestjs/*, @angular/* or sequelize`
            );
        },
        name: "budget-core stays pure"
    },
    {
        check: () => {
            const directory = "apps/web/public/i18n";
            const en = new Set(translationKeys(JSON.parse(read(`${directory}/en.json`))));
            const fr = new Set(translationKeys(JSON.parse(read(`${directory}/fr.json`))));
            return [
                ...[...en].filter((key) => !fr.has(key)).map((key) => `${directory}/fr.json: missing key ${key}`),
                ...[...fr].filter((key) => !en.has(key)).map((key) => `${directory}/en.json: missing key ${key}`)
            ];
        },
        name: "Transloco en.json and fr.json have the same keys"
    },
    {
        check: (files) =>
            forbiddenPackages(files, FORBIDDEN_VALIDATION_PACKAGES).map(
                (violation) => `${violation}\n    every validation goes through an ArkType schema`
            ),
        name: "No class-validator or zod"
    },
    {
        check: (files) => {
            const formatters = files
                .filter((file) => APP_AND_PACKAGE_SOURCES.test(file) && SOURCE_FILE.test(file))
                .flatMap((file) => matchingLines(file, /\bIntl\.DateTimeFormat\b/u));
            return [...forbiddenPackages(files, FORBIDDEN_DATE_PACKAGES), ...formatters].map(
                (violation) => `${violation}\n    date code uses date-fns and @date-fns/tz (TZDate) only`
            );
        },
        name: "No dayjs, moment, luxon or Intl.DateTimeFormat"
    }
];

const files = listFiles();
let failed = false;
for (const guard of guards) {
    const violations = guard.check(files);
    if (violations.length === 0) {
        process.stdout.write(`ok    ${guard.name}\n`);
        continue;
    }
    failed = true;
    process.stderr.write(`error ${guard.name}\n${violations.map((violation) => `  ${violation}`).join("\n")}\n`);
}

if (failed) {
    process.exit(1);
}
