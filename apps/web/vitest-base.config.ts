import ts from "typescript";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

const API_CLIENT_SOURCE = /api-client[\\/]src[\\/].+\.ts$/u;

/**
 * Compiles `@buddy/api-client` sources with TypeScript experimental decorators, like the Angular compiler does in the
 * app build: the default transform would leave its `@Injectable()` decorators as standard decorators, which the
 * runtime cannot parse.
 */
const apiClientDecorators: Plugin = {
    enforce: "pre",
    name: "buddy:api-client-decorators",
    transform(code, id) {
        if (!API_CLIENT_SOURCE.test(id)) {
            return null;
        }
        const output = ts.transpileModule(code, {
            compilerOptions: {
                experimentalDecorators: true,
                module: ts.ModuleKind.ESNext,
                sourceMap: true,
                target: ts.ScriptTarget.ES2022
            },
            fileName: id
        });
        return { code: output.outputText, map: output.sourceMapText ?? null };
    }
};

/**
 * Runner configuration merged by the Angular unit-test builder. The builder bundles the specs but leaves every package
 * external, so vitest loads `@buddy/api-client` itself, and that package ships TypeScript sources with Angular
 * decorators: it is inlined (transformed by vitest) and compiled by {@link apiClientDecorators}. Specs replace the
 * `Api` service with a fake, so its classes are only needed as injection tokens.
 */
export default defineConfig({
    plugins: [apiClientDecorators],
    test: {
        // A browser zone ahead of the instance zone (America/Toronto), so date code cannot depend on the process zone.
        env: { TZ: "Europe/Paris" },
        server: { deps: { inline: ["@buddy/api-client", API_CLIENT_SOURCE] } }
    }
});
