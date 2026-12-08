// @ts-check
import angularEslint from "@angular-eslint/eslint-plugin";

import { withParserServicesShim } from "./parser-services-shim.mjs";

/** angular-eslint TypeScript rules (component and directive selectors, Angular best practices). */
export default withParserServicesShim(angularEslint, "angular");
