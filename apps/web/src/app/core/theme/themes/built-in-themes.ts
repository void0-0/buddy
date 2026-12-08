import type { ThemeDefinition } from "../theme-definition";
import { AURORA_THEME } from "./aurora.theme";

/** The themes shipped with the core, registered under `THEMES` at startup. */
export const BUILT_IN_THEMES: readonly ThemeDefinition[] = [AURORA_THEME];
