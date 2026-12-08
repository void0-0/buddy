// @ts-check
import typescriptEslint from "@typescript-eslint/eslint-plugin";

import { withParserServicesShim } from "./parser-services-shim.mjs";

/** typescript-eslint rules with no native oxlint equivalent (see docs/lint-unported-rules.md). */
export default withParserServicesShim(typescriptEslint, "typescript-js");
