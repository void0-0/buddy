# Lint rules: port from ESLint to oxlint

Buddy lints with [oxlint](https://oxc.rs/docs/guide/usage/linter) in type-aware mode (`oxlint --type-aware`, backed
by `oxlint-tsgolint`). The rule set in `.oxlintrc.json` is a port of the ESLint configuration of the reference
monorepo (API and dashboard configs, plus its two custom NestJS and Angular plugins):

- `eslint` recommended, `typescript-eslint` `strict-type-checked` and `stylistic-type-checked`, and the explicit rules
  (`explicit-member-accessibility`, `explicit-function-return-type`, `strict-boolean-expressions`,
  `switch-exhaustiveness-check`, `consistent-type-imports`, `curly`, `no-shadow`, etc.), with the same options;
- `@vitest/eslint-plugin` `all` on `*.spec.ts`, with the same overrides;
- `angular-eslint` TypeScript rules on `apps/web/**/*.ts` (the component and directive selectors must start with
  `buddy`), the generated helm components of `apps/web/libs/ui` excepted;
- the custom plugins: `import-x/consistent-type-specifier-style` and the `perfectionist` sort rules, with the same
  per-file groups (`*.module.ts`, `*.component.ts`, `*.directive.ts`, `*.pipe.ts`, `*.routes.ts`).

This document lists how each rule without a native oxlint equivalent is handled, and every rule that is not ported.

## Rules run through oxlint JS plugins

oxlint loads ESLint plugins as JS plugins (alpha). Rules built on `@typescript-eslint/utils` need parser services that
oxlint does not provide, so `tools/oxlint/parser-services-shim.mjs` exposes empty parser services without a
TypeScript program. Rules that only need syntax work through it.

| Rule                                                         | Loaded as                               | Notes                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@typescript-eslint/naming-convention`                       | `typescript-js/naming-convention`       | Same options. Selectors that need types (`types` option) would not work; none are used.                                                                                                                                                                                                                                          |
| `@typescript-eslint/sort-type-constituents`                  | `typescript-js/sort-type-constituents`  | Same options.                                                                                                                                                                                                                                                                                                                    |
| `@typescript-eslint/consistent-type-imports` (apps/api only) | `typescript-dm/consistent-type-imports` | The native oxlint rule ignores decorator metadata and would turn classes injected by NestJS into type-only imports, which breaks dependency injection at runtime. The shim declares `emitDecoratorMetadata`, so the rule skips files that have decorators, like typescript-eslint does. The native rule is used everywhere else. |
| `lines-between-class-members`                                | `stylistic/lines-between-class-members` | From `@stylistic/eslint-plugin`, same options (the ESLint core rule is deprecated in favor of it).                                                                                                                                                                                                                               |
| `perfectionist/sort-*`                                       | `perfectionist/*`                       | Same rules and groups as the custom plugins.                                                                                                                                                                                                                                                                                     |
| `@angular-eslint/*` (TypeScript rules)                       | `angular/*`                             | Every rule of `angular-eslint` `tsAll`, except the six listed below.                                                                                                                                                                                                                                                             |

`import-x/consistent-type-specifier-style` is native in oxlint (`import/consistent-type-specifier-style`).

## Rules not ported

| Rule                                                                                                                                                           | Reason                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-octal` (eslint recommended)                                                                                                                                | Not implemented by oxlint. TypeScript already rejects legacy octal literals in strict mode and ES modules, so nothing is lost.                      |
| `vitest/prefer-vi-mocked`                                                                                                                                      | Not implemented by oxlint.                                                                                                                          |
| `vitest/unbound-method`                                                                                                                                        | Not implemented by oxlint. The reference config turned `@typescript-eslint/unbound-method` off in specs, so the specs had only this vitest variant. |
| `@angular-eslint/no-developer-preview`, `no-experimental`, `no-uncalled-signals`, `prefer-signals`, `prefer-signal-model`, `reactive-context-must-read-signal` | They need a TypeScript program (type checker), which oxlint JS plugins do not get. They throw when enabled.                                         |
| `@angular-eslint/template/*` (`templateRecommended`, `templateAccessibility`, `attributes-order`) and inline template processing                               | oxlint does not lint Angular HTML templates.                                                                                                        |
| `*.e2e-spec.ts` overrides                                                                                                                                      | Buddy has unit tests only.                                                                                                                          |

## Deliberate deviations

| Rule                                    | Deviation                                                                  | Reason                                                                                                                                                                                                                                                          |
| --------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript/no-unsafe-enum-assignment`  | Off in `*.spec.ts`                                                         | `oxlint-tsgolint` 7.0.2009 never finishes this rule on `@suites` `Mocked<T>` doubles (the whole lint hangs). Native `enum` is not used in Buddy.                                                                                                                |
| `vitest/prefer-describe-function-title` | Off                                                                        | `@vitest/eslint-plugin` `all` enables it together with `vitest/valid-title`, and the two contradict each other (a function title is not a string). String titles win.                                                                                           |
| `typescript/no-floating-promises`       | `allowForKnownSafeCalls` for the `@vitest/spy` mock setters in `*.spec.ts` | `oxlint-tsgolint` reports `mockResolvedValue` and similar calls on `@suites` doubles as floating promises. They return the mock, not a promise.                                                                                                                 |
| `apps/web/libs/ui/**` (spartan helm)    | Ignored by oxlint (still formatted by oxfmt)                               | Generated by `@spartan-ng/cli` and regenerated on upgrades. Its `hlm*` selectors and class names contradict the app's `buddy` prefix and `*Component` / `*Directive` suffix rules by design, and its upstream code does not follow the strict type-aware rules. |
| `angular/no-pipe-impure`                | Disabled on the `pure: false` line of `buddyDate` and `buddyAmount` only   | Their output follows the active language, which is not a pipe argument: a pure pipe would keep the previous language. Both memoize their last result.                                                                                                           |

Warnings stay warnings, as in the reference config: `bun run lint` fails on errors only.

- Rules added on top of the reference config, from newer upstream versions: `typescript/no-unsafe-class-instance-assignment`,
  `typescript/no-generated-empty-object-type`, `typescript/no-unsafe-enum-assignment` (outside specs) and
  `angular/no-global-document`.
- `ignorePatterns` is wider than the reference config's single `eslint.config.mjs`: build outputs, `packages/api-client/src/**`
  (generated), tool configs (`**/*.config.mjs`, `**/*.config.ts`, `**/*.config.mts`) and the plugin shims in
  `tools/oxlint/**`, which are glue code for the linter itself.
