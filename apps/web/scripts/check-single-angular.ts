/**
 * Fails when the web app and `@buddy/api-client` would not share a single copy of Angular: run before `build` and
 * `test`. Two copies would give the generated client its own `HttpClient` and injector tokens, and every API call
 * would fail at runtime. Checks that the web pins exactly the `@angular/*` and `rxjs` versions of the api-client
 * `devDependencies`, and that both resolve `@angular/core` and `@angular/common` to the same real directory.
 */
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const WEB_DIR = join(import.meta.dir, "..");
const API_CLIENT_DIR = join(WEB_DIR, "..", "..", "packages", "api-client");
const SHARED_PACKAGES = ["@angular/core", "@angular/common"] as const;

interface PackageJson {
    readonly dependencies?: Readonly<Record<string, string>>;
    readonly devDependencies?: Readonly<Record<string, string>>;
}

function readPackageJson(directory: string): PackageJson {
    return JSON.parse(readFileSync(join(directory, "package.json"), "utf8")) as PackageJson;
}

function realPackageDir(fromDirectory: string, packageName: string): string {
    const require = createRequire(join(fromDirectory, "package.json"));
    return realpathSync(dirname(require.resolve(`${packageName}/package.json`)));
}

const errors: string[] = [];
const web = readPackageJson(WEB_DIR);
const apiClient = readPackageJson(API_CLIENT_DIR);

for (const [name, version] of Object.entries(apiClient.devDependencies ?? {})) {
    if (name !== "rxjs" && !name.startsWith("@angular/")) {
        continue;
    }
    const webVersion = web.dependencies?.[name] ?? web.devDependencies?.[name];
    if (webVersion !== version) {
        errors.push(`${name}: @buddy/web pins ${webVersion ?? "nothing"}, @buddy/api-client pins ${version}`);
    }
}

for (const name of SHARED_PACKAGES) {
    const webDir = realPackageDir(WEB_DIR, name);
    const apiClientDir = realPackageDir(API_CLIENT_DIR, name);
    if (webDir !== apiClientDir) {
        errors.push(`${name} resolves to two copies:\n  web:        ${webDir}\n  api-client: ${apiClientDir}`);
    }
}

if (errors.length > 0) {
    process.stderr.write(
        `error: the web app and @buddy/api-client must share one Angular copy.\n${errors.join("\n")}\n` +
            "Align the versions, then run `bun install` at the repository root.\n"
    );
    process.exit(1);
}
