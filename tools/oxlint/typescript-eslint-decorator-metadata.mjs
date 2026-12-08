// @ts-check
import typescriptEslint from "@typescript-eslint/eslint-plugin";

import { withParserServicesShim } from "./parser-services-shim.mjs";

/**
 * typescript-eslint rules for code compiled with `emitDecoratorMetadata` (apps/api). Used for `consistent-type-imports`:
 * the native oxlint rule does not know about decorator metadata and would turn injected classes into type-only imports,
 * which breaks NestJS dependency injection at runtime.
 */
export default withParserServicesShim(typescriptEslint, "typescript-dm", { emitDecoratorMetadata: true });
