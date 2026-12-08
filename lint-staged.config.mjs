/**
 * Runs on staged files from the pre-commit hook, after gitleaks.
 * oxlint runs type-aware so the staged files are checked with the same rules as `bun run lint`.
 *
 * @type {import("lint-staged").Configuration}
 */
export default {
    "*.{ts,mts,cts,js,mjs,cjs}": ["oxlint --type-aware --fix", "oxfmt --no-error-on-unmatched-pattern"],
    "*.{json,jsonc,md,yml,yaml,html,css}": ["oxfmt --no-error-on-unmatched-pattern"]
};
