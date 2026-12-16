# CLAUDE.md

Guidance for working in this repository: what Buddy is, how the code is organised, the conventions the lint does not
catch, and the rules that are not negotiable.

## What Buddy is

Buddy is a self-hosted, general-purpose **budget app** with no login. One instance manages several **households**, each
with its own participants. The app is a modular shell: each budgeting feature is a module plugged into it.

The MVP ships one module, **monthly budget** (`monthly-budget`): incomes, fixed and variable expenses, a **template**
that plans each participant's share of every expense and the paycheck that funds it, and **budget months**, each a
snapshot of the template to tick off.

**Terminology.** Never use "sheet" (or "fiche"). In the UI a budget month is a **Month** ("Months" in navigation); in
code it is `BudgetMonth`, so it is not confused with a `month` value (`YYYY-MM`).

The mascot is **Budou**, pronounced "Bah-doo", an orange tuxedo cat in a bow tie (drawn as a round face).

## Repository layout

A Bun + Turborepo monorepo (`workspaces: apps/*, packages/*`).

| Path                   | Holds                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`             | NestJS API, built with `nest build` and run with `bun dist/main.js` (Bun runtime).                                                                      |
| `apps/web`             | Angular app (standalone, zoneless, signals), Tailwind 4, spartan-ng helm components in `libs/ui`.                                                       |
| `packages/contracts`   | ArkType schemas shared by api and web: request/response bodies, value objects, settings values, WebSocket payloads.                                     |
| `packages/budget-core` | Pure TypeScript business logic of the monthly budget: schedule engine, rounding, template validation, auto-balance, budget-month generation and status. |
| `packages/api-client`  | Typed client generated from the API OpenAPI document. Never edit by hand.                                                                               |
| `tools/oxlint`         | Shims that let ESLint plugins run as oxlint JS plugins (see `docs/lint-unported-rules.md`).                                                             |
| `tools/*.ts`, `*.sh`   | Repository scripts: `check-guards.ts` (project guards), `check-generated.sh` and `release-image-tags.ts` (image tags of a release, `release/`).         |
| `.github`              | CI workflows, the `setup-bun-workspace` composite action, `CODEOWNERS` and the pull request template.                                                   |

### API architecture (hexagonal: ports as abstract classes, Sequelize adapters)

- `src/common/`: shared kernel, bound in the global `KernelModule` and `DatabaseModule`:
    - `config/`: environment schema, validated once at boot (`ENV` token);
    - `clock/`: `Clock` port (`now()`, `today()` as `TZDate` in `TZ`), the only source of the current time; its
      `TZDate` is the ES module declaration `@buddy/budget-core` takes (see Known traps);
    - `ids/`: `IdGenerator` port (UUID v7 adapter), the only source of new entity ids;
    - `household-context/`: `HouseholdContextGuard`, `@CurrentHousehold()`, `HouseholdContext` and the
      `HouseholdContextResolver` / `HouseholdDeletionCascade` ports every household-scoped module uses, and the
      `ActiveHouseholdsReader` port the jobs list the active households with;
    - `household-resources/`: the `ParticipantLookup` / `AccountLookup` ports (read participants and accounts, with a
      `RowLock`), the `ParticipantDeletionCascade` registry and the `AccountDeletionChecks` registry (a check throws
      to refuse an account deletion), bound by the global `HouseholdResourcesModule` of `modules/household`;
    - `settings/`: the `EffectiveSettingsReader` port and the `EffectiveSettingsChangeHooks` registry (both bound by the
      global `SettingsAccessModule`, which exports only them) the modules applying a setting use, and the
      `MonthlyBudgetStateReader` port the rounding impact preview and the budget month
      generation read (bound by the global `MonthlyBudgetStateModule` of `modules/monthly-budget`, which also binds
      the `MonthlyBudgetResourcesReader` port of monthly-budget `shared` the template reads participants, accounts,
      incomes and expenses with; the template module exports the `TemplateStateReader` the state module reads);
    - `transactions/`: `DatabaseTransactionsFactory.spawn(work, { transaction? })` port and its Sequelize adapter,
      which runs a top-level unit of work again (up to 3 attempts, jittered backoff) when it loses a MySQL lock
      conflict (deadlock 1213, lock wait timeout 1205), then answers 409 `CONCURRENT_UPDATE`
      (`ConcurrentUpdateException`); work joining an outer transaction is not retried on its own. **A unit of work
      passed to `spawn` must be re-runnable**: no side effect outside the transaction except through `afterCommit`
      (callbacks of a failed attempt are dropped). A failed rollback never masks the original error;
      `transaction.afterCommit(callback)` for side effects of committed changes (run only after a successful
      COMMIT, each in its own try/catch: a failing callback is logged, never rethrown); `toSequelizeTransaction(t)`
      in repositories; `*.mock.ts` doubles for specs;
    - `persistence/`: `transformToDomain`, `parseJsonColumn(schema, value, column)` and
      `UnableToTransformToDomainException` for the mappers, `RepositoryOptions` / `LockingRepositoryOptions` and
      `RowLock` (`FOR SHARE` / `FOR UPDATE` reads);
    - `domain/exceptions/`: `NotFoundDomainException` (404), `ConflictDomainException` (409) and
      `RuleViolationDomainException` (422), each with a `DomainErrorCode`; extend them per rule. An error whose body
      carries details (`AMOUNT_NOT_ROUNDED`, `ACCOUNT_IN_USE`) overrides `toResponse()` with its contracts response
      schema;
    - `http/`: `createArkDto(schema)` (requests) and `createArkResponseDto(schema)` (responses, morphs refused),
      `@ApiErrorResponses(...kinds)` (`withErrorBody(kind, Dto)` documents a detailed error body), the global `ArkValidationPipe` (422 `ValidationErrorResponse`) and the global
      `DomainExceptionFilter` (`DomainErrorResponse`);
    - `openapi/`: the OpenAPI 3.1 document builder.
- `src/database/`: Sequelize connection, Umzug migration runner (`DB_MIGRATE_ON_START`), `migrations/`.
- `src/realtime/`: socket.io gateway on `/api/ws` (every connection in the `app` room, `household:join` to follow one
  household room), the `RealtimeEventPublisher` port services call (`publish(event, transaction)` sends after the
  commit) and the bridge that validates each event and sends it to its room.
- `src/modules/`: one bounded context per folder.
    - `core/`: households, layered settings (global, household, module of a household).
    - `household/`: participants, accounts (scoped by household).
    - `monthly-budget/`: incomes, expenses, template, budget-months.
- Inside a module, each domain has the same shape:
    - `domain/`: pure classes and pure functions (`*.domain.ts`, `types/`). No decorators, no Swagger, no framework.
    - `application/repositories/`: ports as `abstract class XRepository`, plus `attributes/`, `options/`, `exceptions/`.
    - `application/services/`: use cases (`*.service.ts` + `*.service.spec.ts`).
    - `http/`: controllers and `dto/` (request and response).
    - `infrastructure/sequelize/`: `models/`, `mappers/` (`sequelizeToXDomain`, guarded by `arePropertiesDefined`),
      `repositories/` (`SequelizeXRepository implements XRepository`), and `sequelize-<domain>.module.ts` binding
      `{ provide: XRepository, useClass: SequelizeXRepository }`.
- Domain errors are mapped to HTTP by a global exception filter. Every scoped route lives under
  `/api/households/:householdId/...`; module routes under `/api/households/:householdId/<module-id>/...`.
- The household context is a public surface in `src/common/household-context/`, so household-scoped modules never
  import `modules/core/...`: a household-scoped controller uses `@UseGuards(HouseholdContextGuard)` and reads the
  resolved `HouseholdContext` with `@CurrentHousehold()`. The ports (`HouseholdContextResolver`,
  `HouseholdDeletionCascade`) are bound by the global `HouseholdContextModule` of `modules/core/households`.
    - The guard answers 409 `HOUSEHOLD_SETUP_REQUIRED` while no household exists (before checking the id format), 422
      for an invalid id, 404 for an unknown household and 409 `HOUSEHOLD_ARCHIVED` for any write (not `GET`, `HEAD`,
      `OPTIONS`) on an archived one.
    - Every write use case of a household-scoped module first calls
      `HouseholdContextResolver.lockWritable(householdId, transaction)` inside its transaction (`SELECT … FOR SHARE`
      on the household, then the archived check), so a concurrent archival or deletion cannot slip between the guard
      and the write.
- Households: archiving an archived household and unarchiving an active one are idempotent no-ops (200, no event).
  The last active household can be neither archived nor deleted (409 `LAST_ACTIVE_HOUSEHOLD`); archive and delete
  lock the active households and the target in one `SELECT … FOR UPDATE` (one lock order, no deadlock).
- A module never imports another module's internals. Adding a module means a new folder and a new registration, without
  touching existing modules. `budget-core` never imports `@nestjs/*`, `@angular/*` or `sequelize`.
- `budget-core` holds the business rules so the web app validates and auto-balances live with exactly the backend's
  rules. The backend stays the authority.

## Commands

Run everything from the repository root.

```bash
bun install
bun run build          # turbo run build
bun run test           # turbo run test (vitest, unit tests only)
bun run lint           # oxlint --type-aware (errors fail, warnings do not)
bun run format         # oxfmt
bun run format:check   # what CI runs
bun run start:dev      # turbo run start:dev (needs apps/api/.env and a MySQL, e.g. the dev database below)
(cd apps/api && docker compose up -d)  # local dev MySQL 8.4 (persistent volume, 127.0.0.1:DB_PORT, reads apps/api/.env)
bun run generate:openapi  # writes apps/api/openapi.json (git-ignored), then regenerates packages/api-client/src
bun run check:generated   # regenerates both (no cache), fails if packages/api-client/src differs from the generated client
bun run check:guards      # project guards (tools/check-guards.ts), also run by CI
bun run test:tools        # vitest specs of the repository scripts (tools/), also run by CI
docker compose up -d --build  # self-host stack from this checkout (needs a root .env, see .env.example)
```

The API reads its configuration from environment variables (Bun loads `apps/api/.env`). `apps/api/.env.example` lists
them with placeholders. `apps/api/docker-compose.yml` (project `buddy-dev`) runs the local dev database from the same
file: `DB_NAME`, `DB_USER` and `DB_PASSWORD` create the database and its user on the first start of the volume, and
`DB_PORT` is the host port (loopback only). `turbo run start:dev` passes the API variables of the shell through
(`passThroughEnv` in `apps/api/turbo.json`): add a new API variable there too.

## Hard conventions

These are rules, not preferences.

- **Validation: ArkType only.** Every object validation (request bodies, query and params, environment variables,
  settings values, JSON columns, WebSocket payloads, web forms) goes through an `arktype` schema, from
  `packages/contracts` when it is shared. TypeScript types are derived from the schemas (`typeof schema.infer`), never
  duplicated. Never add `class-validator`, `class-transformer` validation or `zod`.
- **Dates: date-fns only.** All date code (computation, comparison, formatting, parsing) uses `date-fns`, and
  `@date-fns/tz` (`TZDate`) for the configured `TZ`. No manual arithmetic on `Date`, no `Intl.DateTimeFormat`, no
  `dayjs`, `moment` or `luxon`.
- **Money: integer cents.** Every amount is an integer number of cents (`amountCents`). No floating-point money. Amounts
  are displayed with `Intl.NumberFormat` (the only allowed `Intl` formatter).
- **Nullability.** Use `isDefined`, `isPropertyDefined` and `arePropertiesDefined` from `@recursyve/nice-ts-utils`
  for null checks, not truthiness.
- **Format and lint.** oxfmt (`.oxfmtrc.json`: 4 spaces, 120 columns, double quotes, no trailing commas, sorted
  imports) and oxlint type-aware (`.oxlintrc.json`). Do not loosen a rule to make code pass; fix the code.
- **Tests: vitest unit tests only.** Specs sit next to the file (`*.spec.ts`). API services are tested with `@suites`
  (`TestBed.solitary(Class).compile()`, `unitRef.get(Dep)` for the doubles) and `unplugin-swc`; the web app uses the
  Angular vitest runner. No e2e or integration test suites.
- **i18n: Transloco** (`@jsverse/transloco`) in `en` and `fr`. No user-facing string is hardcoded; `en.json` and
  `fr.json` always have the same keys. Dates are formatted with date-fns locales `enCA` / `frCA`.
- **UI components: spartan helm only** (generated in `apps/web/libs/ui`). Selector prefix `buddy`.
- **No hardcoded colors.** Components use theme tokens only (`bg-primary`, `text-tertiary`, `border-border`...), never
  hex, rgb or oklch literals, and never raw Tailwind palette colors.
- **Language.** Code, comments, logs, commit messages, the README and all repository docs are in English.
- **No console logging** in `apps/*/src`: use the NestJS `Logger` in the API.

## UX principles

The UI must feel simple, inviting and easy to use, on a professional base.

- **Not a "government form".** No dense forms, no admin jargon, no walls of grey tables. Generous spacing, rounded
  corners, readable typography, restrained use of theme colors. Budou appears in empty states and celebrations.
- **Minimize clicks per action.**
    - One click ticks a month line. No confirmation, except the archive (freeze) modal on the last line of a late month.
    - Inline editing with autosave in lists and in the template grid.
    - Quick-add rows and short dialogs with smart defaults.
    - Frequent actions are one click away.
- **Keyboard first.** Keyboard shortcuts, and a natural Tab / Enter flow through forms and grids.
- **Responsive feedback.** Optimistic updates, and validation errors shown inline next to the field.
- **Mobile-friendly**, starting with the Months page.

## Theme and colors

- A theme (`ThemeDefinition`) has a light and a dark palette of spartan/shadcn tokens, plus `tertiary` (each with its
  `-foreground`) and `chart-1` to `chart-5`. Themes are registered through the `THEMES` multi-provider; the future
  theme-customization module adds themes without touching the core.
- **Status colors are fixed core tokens**, defined for light and dark, and not themable: `success` (hue around 150),
  `warning` (hue around 80) and `destructive` / error (hue around 27). They are used for toasts, banners, input
  validation and badges.
- **Info is a fixed blue core token**, `info` (hue around 250, with `info-foreground`), for messages that inform
  without alarming (the `info` banner tone). It is not a status color: theme colors may sit near its hue, so
  `validateThemeColors` does not guard it.
- Banners (tones `info`, `success`, `warning`, `destructive`) and toasts (`TOAST_CLASSES` in `core/notifications`, passed
  to the shell's toaster) show each feedback color the same way: a tint of the color over the surface, a border and an
  icon of that color.
- **Theme colors stay away from status colors.** For `primary`, `secondary`, `tertiary`, `accent` and `ring`, in both
  light and dark palettes, the OKLCH hue distance to every status hue is at least 45° whenever the color's chroma is at
  least 0.04. This is enforced by a pure `validateThemeColors(theme)` function with tests; the future
  theme-customization module reuses it to restrict the colors a user can choose.
- Status and info color values (OKLCH):

    | Token         | Light                  | Dark                   |
    | ------------- | ---------------------- | ---------------------- |
    | `success`     | `oklch(0.55 0.13 150)` | `oklch(0.72 0.14 150)` |
    | `warning`     | `oklch(0.75 0.15 80)`  | `oklch(0.80 0.14 80)`  |
    | `destructive` | `oklch(0.56 0.20 27)`  | `oklch(0.68 0.18 27)`  |
    | `info`        | `oklch(0.53 0.15 250)` | `oklch(0.72 0.13 250)` |

- **Default theme: "Aurora"**, every hue at least 60° from the closest status hue, every token / `-foreground` pair
  passing WCAG AA contrast (checked by a test):

    | Token               | Light                    | Dark                   |
    | ------------------- | ------------------------ | ---------------------- |
    | `primary` (indigo)  | `oklch(0.50 0.17 275)`   | `oklch(0.72 0.14 275)` |
    | `secondary` (cyan)  | `oklch(0.62 0.11 215)`   | `oklch(0.76 0.10 215)` |
    | `tertiary` (orchid) | `oklch(0.60 0.16 325)`   | `oklch(0.74 0.13 325)` |
    | `background`        | `oklch(0.985 0.006 275)` | `oklch(0.17 0.02 275)` |

- Budou's coat uses the fixed orange token `--budou-fur` (`oklch(0.76 0.11 62)`): its chroma stays moderate (0.11) so the
  mascot never reads as a warning or an error. His tuxedo markings (`--budou-belly`), eyes and shade are fixed core
  tokens too; his cheeks and bow tie come from theme tokens (`tertiary`, `primary`), so the mascot follows light/dark
  mode and future themes.

## Git workflow

- `main` is production (what is released). `dev` is the integration branch.
- Every feature gets a branch from `dev` and a pull request to `dev`. The repository owner reviews and merges; never
  merge a pull request yourself. Promoting `dev` to `main` and publishing releases belong to the owner.
- Commit messages follow Conventional Commits (enforced by commitlint in the `commit-msg` hook), with no AI attribution
  of any kind (no `Co-Authored-By` trailer, no "generated with" line).
- The `pre-commit` hook runs **gitleaks first** (`gitleaks git --pre-commit --staged`), then lint-staged (oxlint and
  oxfmt on staged files). Install gitleaks locally; never bypass the hook.

## Secrets

- Never commit secrets, real environment variables or `.env` files. Only `.env.example` files are versioned, with the
  literal placeholder `change-me` for every secret.
- `.gitleaks.toml` only allowlists `bun.lock` (integrity hashes). `change-me` trips no default rule, so no placeholder
  allowlist exists. Never add a path allowlist: gitleaks skips path-matched files entirely.

## Docker and CI

- **Images.** `apps/api/Dockerfile` and `apps/web/Dockerfile` build from the repository root (`docker build -f
  apps/<app>/Dockerfile .`): `turbo prune @buddy/<app> --docker`, install, `turbo run build`, then a final
  `oven/bun:<x.y.z>-alpine` stage (exact tag, `BUN_IMAGE` build argument, same version as `packageManager`) running
  as the non-root `bun` user. The app files are owned by root (no `--chown`), so `bun` cannot change them. The prune
  stage runs the turbo version of the root `package.json`; `tsconfig.base.json` is copied by hand (turbo prune
  only copies workspaces).
    - The API image keeps the isolated-linker layout of the production install (root `node_modules/.bun` store,
      per-workspace `node_modules` links) and copies the `dist/` of `contracts`, `budget-core` and the API next to it.
      It runs `bun dist/main.js` from `apps/api`; migrations run at boot.
    - The web image holds no `node_modules`: `bun run build` in `apps/web` type-checks the server, runs `ng build`, and
      bundles `server/serve.ts` into `dist/server/serve.js` (`build:server`), which the image runs next to
      `dist/web/browser`.
    - Every `RUN` stage runs on `$BUILDPLATFORM` (their output is JavaScript and static files), so a multi-arch build
      only copies files into each target stage. This holds because no production dependency of the API ships a native
      binary (none declares `os` / `cpu` in `bun.lock`); adding one means moving the API `deps` stage back to the target
      platform.
- **Web server (`apps/web/server`).** `serve.ts` serves the browser build (hashed bundles and `media/` immutable,
  everything else `no-cache`; an unknown path without an extension gets `index.html`, a missing file with one a 404),
  proxies `/api/*` to `API_UPSTREAM` (HTTP, socket.io polling and WebSocket upgrades, every end-to-end header such as
  `x-buddy-socket-id` forwarded, hop-by-hop ones dropped) and answers `/healthz`. It is the edge: it replaces the
  client's `forwarded` / `x-forwarded-*` headers with what it saw. Upstream HTTP calls stop after 60 s (504; above
  socket.io's 25 s long-poll) or when the browser goes away (`AbortSignal.any`), request bodies are capped at 1 MB
  (413; the API's own JSON limit is Express's 100 kB), and the WebSocket relay is bounded: at most 256 messages / 1 MB
  queued before the browser side opens, 4 MB of backpressure on either side, then both sides close with 1013 (a
  message Bun drops closes them with 1011). Its env (`PORT`, `API_UPSTREAM`,
  `STATIC_ROOT`) is an ArkType schema. The pure parts are unit-tested by plain vitest (`bun run test:server`, part of
  the web `test`), outside the Angular unit-test builder; `server/tsconfig.json` (Bun types, no DOM lib: the DOM
  `WebSocket` has no `headers` option) covers lint and `typecheck:server`. It never imports from `src/`.
- **docker-compose.yml.** `db` (MySQL 8.4, `db-data` volume, healthcheck), `api` (waits for a healthy `db`), `web`
  (waits for a healthy `api`); only `web` publishes a port, `${WEB_BIND:-127.0.0.1}:${WEB_PORT:-8080}` (loopback
  unless the self-hoster opens it to the LAN). Every API variable is passed explicitly from
  the root `.env` (`.env.example` lists exactly the API env schema plus `BUDDY_VERSION`, `WEB_BIND`,
  `WEB_PORT` and `MYSQL_ROOT_PASSWORD`): add a new API variable to `env.schema.ts`, `apps/api/.env.example`, the root `.env.example`
  and the `api` service together. `api` and `web` run with `init: true`: as PID 1, Bun ignores the SIGTERM NestJS
  re-sends itself after its shutdown hooks, so the container would wait for the kill timeout.
- **Workflows.** `api-dev.yml` / `web-dev.yml` (pull requests to `dev` or `main`, pushes to `dev`, `paths` filters)
  call `secrets-scan.yml` and `<app>-quality-checks.yml`; `api-production.yml` / `web-production.yml` (release
  published) check that the release targets `main` (the branch, or a commit SHA on it) and that the tagged commit is
  on `main`, then run the scan, the checks and `publish-image.yml` (multi-arch, `type=gha` cache scoped per image).
    - Image tags come from `tools/release-image-tags.ts` (logic and specs in `tools/release/`): the version is the
      release tag without its leading `v`, validated as SemVer without build metadata (`v1.2.0` -> `1.2.0`). The image
      is pushed with its version tag only; right after the push, the script reads the live list of published releases
      (`gh api`, `contents: read`) and `latest` moves (`docker buildx imagetools create`) only for a stable release
      (not flagged prerelease, no prerelease suffix) whose version is the highest published stable one (equal
      counts). So `latest` never goes backwards, even when an older release is published or runs after a newer one.
    - Reusable workflows declare no `concurrency`: a group shared with the caller deadlocks. Dev workflows cancel
      in-progress runs per ref. Production workflows use one group per release tag, never cancelled (a cancelled run
      could leave an image half published): GitHub keeps only one pending run per group, so a shared group would drop
      a queued release. Parallel releases are safe thanks to the forward-only `latest`.
    - Every action is pinned to a full commit SHA with its version in a comment; jobs declare minimal `permissions`
      (`packages: write` only on the publish job). Validate with `actionlint` after any change.
    - The secrets scan runs the gitleaks binary (version and sha256 pinned in `secrets-scan.yml`, matching the local
      hook) on the whole history, not `gitleaks/gitleaks-action`, which refuses `release` events and only scans the
      event's commits.
    - The quality checks run `check:guards`, `test:tools`, `format:check`, `lint`, `turbo run test` and `build` on `@buddy/<app>...`
      (the app and the packages it depends on), and `check:generated`. A new project rule that a script can check
      belongs in `tools/check-guards.ts`, with an error message that says how to fix it.
- **Maintainer notes (GitHub settings).**
    - A ghcr package pushed for the first time is private: after the first release, make `buddy-api` and `buddy-web`
      public in each package's settings, or self-hosters cannot pull them.
    - The dev workflows have `paths` filters: a pull request that touches none of those paths gets no run, so a
      required status check on them stays pending forever. Do not mark them as required without a path-independent
      gate job.
- **Formatting.** oxfmt also formats YAML and Markdown, with the repository's 4-space indentation (it does not follow
  `.editorconfig`'s 2 spaces for YAML): run `bun run format` after editing workflows or `docker-compose.yml`.

## Known traps

- `apps/api` is compiled by `nest build` with the `tsc` builder (exact `emitDecoratorMetadata` output) to CommonJS, then
  run by Bun. NestJS dependency injection relies on decorator metadata: an injected class must be a value import.
  `consistent-type-imports` is configured to respect this in `apps/api`; do not turn injected classes into
  `import type`.
- mysql2 refuses to fetch the MySQL server RSA key over plain TCP (`caching_sha2_password`). Set
  `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` only on a trusted private network (local dev, docker-compose network); otherwise
  connect over TLS.
- `@suites/doubles.vitest` needs vitest `globals: true` and the `apps/api/types/suites.d.ts` reference for the
  `Mocked<T>` type.
- TypeScript is pinned to `~6.0`: Angular and `@nestjs/cli` do not support TypeScript 7 yet.
- Workspace packages export their sources under a `buddy-source` condition, so type-aware lint works before any
  `dist/` is built: a `tsconfig.json` sets `customConditions: ["buddy-source"]` and its `tsconfig.build.json` resets it
  to `[]` to compile against `dist/`. An app importing a package must do the same, or its build compiles the
  package sources.
- A DTO is a subclass of `createArkDto(schema)`: `export class CreateXDto extends createArkDto(createXRequestSchema) {}`.
  A whole `@Body()`, `@Query()` or `@Param()` must be typed with such a class: anything else fails with a 500, so a
  route cannot skip validation. Named fields (`@Param("id")`) are not validated by the pipe. The exact JSON Schema
  travels as the `x-ark-dto-schema` class extension and replaces the component `@nestjs/swagger` builds; predicates
  and morphs are documented by their base (input). Response DTOs use `createArkResponseDto(schema)`, which refuses
  morphs (the document would describe their input), with `@ApiOkResponse({ type: XDto })`.
- Every route from step 4 on declares its errors with `@ApiErrorResponses(...)` from `common/http` (422 validation
  always; `DomainErrorKind.NotFound` / `Conflict` / `RuleViolation` add 404, 409 and the domain 422), so the error
  models reach the generated client. `packages/api-client/ng-openapi-gen.json` also sets `ignoreUnusedModels: false`
  as a safety net.
- Every route declares its `operationId` with `@ApiOperation({ operationId })`, right under its HTTP method decorator:
  a readable verb-noun camelCase name, unique in the API (`listHouseholds`, `createIncome`, `updateBudgetMonthLine`,
  `previewRoundingImpact`). It names the generated client function. `src/app-openapi.spec.ts` builds the real
  document and fails on a missing id (NestJS's `<Controller>_<method>` fallback), one that is not camelCase, or a
  duplicate.
- **Five common columns on every table, without exception**: `id` (UUID v7 primary key, from `IdGenerator`),
  `archived_at`, `created_at`, `updated_at`, `deleted_at` (all `DATETIME(3)`). Migrations spread `commonColumns()`
  (`migrations/common-columns.ts`) into every `createTable`; models extend `CommonColumnsModel` and are declared with
  `@CommonTable({ tableName })` (`common/persistence/sequelize/`), which sets `underscored` and `paranoid`.
  `src/database/common-columns.spec.ts` fails when a migration or a `*.model.ts` lacks one. `archived_at` only has a
  behaviour where the domain defines one (households, later budget months); elsewhere it stays null, and domain
  classes and API responses carry it only where it is used.
- **Every table name is lowercase snake_case** (`households`, `fixed_expenses`...), the migrations table included
  (`sequelize_meta`, `MIGRATIONS_TABLE` in `database.module.ts`): `^[a-z][a-z0-9]*(_[a-z0-9]+)*$`.
  `src/database/common-columns.spec.ts` fails when a migration's `createTable`, a model's `tableName` or
  `MIGRATIONS_TABLE` does not match it.
- **Database columns are snake_case** (`household_id`, `archived_at`, `sort_order`, `created_at`, `deleted_at`...),
  TypeScript attributes camelCase (`underscored: true`); migrations write the snake_case names. Tables are created
  with `TABLE_OPTIONS` (`utf8mb4`, `utf8mb4_0900_ai_ci`).
- **Soft delete, for every resource.** A deleted resource keeps its row with `deleted_at` set and disappears from
  every read: models set `paranoid: true` and repositories expose `softDelete...`, never a hard delete. Deleting a
  resource soft-deletes its sub-resources in the same transaction. For households, each household-scoped module
  registers a handler with `HouseholdDeletionCascade` in `onModuleInit` that soft-deletes its rows of the household
  (participants, accounts, incomes, expenses, the template and the budget months do). Deleting a participant
  soft-deletes its incomes (`ParticipantDeletionCascade`, each income publishes its `deleted` event); deleting an
  account an expense still uses is refused with 409 `ACCOUNT_IN_USE` and the expenses (`AccountDeletionChecks`). The
  deleted row is locked `FOR UPDATE` first and every write referring to a participant or an account reads it
  `FOR SHARE`, so neither side can slip between the check and the write. Update and delete use cases read their row `FOR UPDATE`
  in the transaction, so a row deleted meanwhile answers 404 with no event. The template follows the other domains
  through registries, so none imports it: `ExpenseSyncHooks` (monthly-budget `shared`; creating an expense creates
  its line, deleting it soft-deletes the line with its shares and contributions), `IncomeDeletionCascade` (`shared`;
  contributions of deleted incomes, including those of a deleted participant), `IncomeChangeHooks` (`shared`; an
  income moved to another participant loses its contributions, a schedule with fewer planned paychecks loses those
  of the paychecks it no longer plans) and `ParticipantDeletionCascade` (shares of a deleted participant). Each of
  these changes locks the template row `FOR UPDATE`, increments its `version` once per transaction and publishes it;
  a new participant or income needs no row (the template is read in step with the resources, with 0 until amounts
  are saved). Deleting a household
  publishes its `deleted` event to the `app` room and to the household's room; children publish no event.
  Settings too: a key set to `null` soft-deletes its row, and setting it again inserts a new row (the generated
  `active_scope` column keeps (scope, key) unique among live rows); deleting a household soft-deletes its layers
  (`household:<id>` and `household:<id>:module:*`, a `HouseholdDeletionCascade` handler of `SettingsService`). A
  settings PUT locks the household first for a household or module scope (`lockWritable`), reads the target scope's
  rows `FOR UPDATE` and the more general layers `FOR SHARE`; the deadlocks two inserts into an empty scope (or a
  rounding rewrite and an amount write) can hit are retried by `spawn`, and a conflict that outlasts the retries, or a
  duplicate in `settings_active_scope_key`, answers 409 `SETTING_CONCURRENT_UPDATE`. Repositories map a `UniqueConstraintError` to a domain error only for their own
  index (`isUniqueIndexViolation`), and rethrow anything else.
- **Unique names within a household** (participants, accounts): case-insensitive, soft-deleted rows ignored. The
  database enforces it with the generated `name_key` column (`IF(deleted_at IS NULL, LOWER(name), NULL)`) and a
  unique index on (`household_id`, `name_key`) (`addNameKeyColumn` in `migrations/`); the service checks it first
  for a clean 409 `NAME_ALREADY_USED`, and the repository maps a concurrent `UniqueConstraintError` to the same error.
- Migrations are TypeScript files in `apps/api/src/database/migrations/`, named `<yyyyMMddHHmm>-<description>.ts`,
  exporting a `Migration` whose `name` is the file name. They are not discovered by a glob: append each one to
  `MIGRATIONS` in `migrations/index.ts` (a spec checks names and order). Applied names are stored in
  `sequelize_meta`. Until the first release (no deployed database), existing migrations may be edited in place;
  from the first release on, never edit or rename an applied migration: add a new one. Data migrations are allowed
  (the first one, `202612091000-move-module-settings-to-households`, copies each `module:<id>` value into the module
  layer of every household that is not deleted, then soft-deletes it): they run in one transaction, write the common
  columns themselves (a new id from the `uuid` `v7` the `IdGenerator` adapter uses), soft-delete instead of deleting,
  and copy JSON values in SQL rather than through JavaScript.
- `generate:openapi` boots `AppModule` in NestJS preview mode (no provider is instantiated). Keep everything the
  document needs in decorators and DTO classes, not in provider constructors. `apps/api/turbo.json` overrides its
  cached outputs (`openapi.json`, `dist/**`) so a cache hit never restores `apps/api/src`.
- `packages/api-client` is generated by `ng-openapi-gen` from `apps/api/openapi.json`, and `src/` is **committed**: it is
  the reviewable surface of the API. Never edit it by hand (oxfmt and oxlint ignore it); change the API, run
  `bun run generate:openapi` and commit the diff. Turbo runs `@buddy/api#generate:openapi` before
  `@buddy/api-client#generate:openapi` (`packages/api-client/turbo.json`).
    - `bun run check:generated` (`tools/check-generated.sh`) regenerates both and fails on any difference or
      uncommitted generated file; the CI of step 10 runs it instead of generating the client. It passes `--force`
      because a turbo cache hit restores `src/**` without deleting the files it does not hold, and may skip the
      restore when its outputs look current, so a cached run can leave stale or hand-edited files in place.
    - Calls go through the generated functions and the `Api` service: `api.invoke(createIncome, params)` returns a
      `Promise` (`promises: true`). The paths already start with `/api` and `rootUrl` defaults to `""`, so calls stay
      on the same origin.
    - The package ships sources only (every export condition points to `src/index.ts`): `@Injectable` classes must be
      compiled by the Angular compiler of the web app, so there is no `dist/`. Its `build` only type-checks.
    - `test/contracts-fidelity.ts` asserts, at type-check time, that each generated model is deeply equivalent to its
      `@buddy/contracts` type (same keys at every depth, no `any`; its `@ts-expect-error` negative cases keep the
      helper strict). `test/contracts-fidelity.spec.ts` fails when a model of `src/models.ts` has no pair there: add
      one for each new model. A failure means the API document drifted from the contracts.
    - The generated functions type only the success body; error bodies reach the web as `HttpErrorResponse.error`
      (`any`). Narrow them with the contracts schemas (`domainErrorResponseSchema`, `validationErrorResponseSchema`,
      the detailed error schemas), never with a cast. Nested shapes are inlined, so a named sub-shape (`IncomeSchedule`,
      `TemplateLine`, `BudgetMonthSummary`...) is imported from `@buddy/contracts`, and inputs are validated with the
      contracts schemas: the generated models carry no constraint (integer, bounds, UUID, `YYYY-MM`).
- Requirements for the web app, which consumes the workspace packages:
    - `@angular/build` takes custom export conditions only from the builder `conditions` option, which replaces the
      defaults (list `["module", "production"]`, or `development`, explicitly if it is ever set), and ignores the
      tsconfig `customConditions`; the unit-test builder ignores custom conditions entirely. So the web consumes
      `@buddy/contracts` and `@buddy/budget-core` from their `dist/` (turbo `^build` builds them first), not through
      `buddy-source` (`apps/web/tsconfig.json` keeps `buddy-source` for the type-aware lint; `tsconfig.app.json` and
      `tsconfig.spec.json` reset it). `@buddy/api-client` resolves to its `src/` under every condition.
    - One Angular copy: the web pins exactly the same `@angular/*` and `rxjs` versions as the `devDependencies` of
      `@buddy/api-client`, and `apps/web/scripts/check-single-angular.ts` (run first by the web `build` and `test`)
      asserts it and that the `realpath` of `@angular/core` and `@angular/common` is the same from both packages. Two
      copies would give the client its own `HttpClient` and injector tokens.
    - `importHelpers` is off in the web tsconfig: the api-client sources are compiled by the web build but resolve
      modules from `packages/api-client`, where `tslib` does not exist.
    - The unit-test builder leaves every package external, so vitest loads `@buddy/api-client` itself:
      `apps/web/vitest-base.config.ts` inlines it and compiles it with experimental decorators. Specs never use the
      real `Api`: they provide `createFakeApi()` / `provideFakeApi()` (`src/testing/fake-api.ts`).
    - A functional guard or initializer calls every `inject()` before its first `await` (the injection context does
      not survive it).
    - The web reads the currency and the time zone from `GET /api/app-config` (`AppConfigService`, loaded at
      startup), never from a build-time constant.
    - Helm components in `apps/web/libs/ui` are generated by `@spartan-ng/cli` (style `vega`, `components.json`),
      which is not a dependency (it pulls Nx and zod): to add one, `bun add -d @spartan-ng/cli@<brain version>` in
      `apps/web`, `bunx ng g @spartan-ng/cli:ui <name> --defaults`, then remove the CLI. The generated code is owned
      (edited where needed: overlays use `bg-scrim`, never `bg-black`), formatted, and ignored by oxlint
      (`docs/lint-unported-rules.md`).
    - Colors: `ThemeService` writes the theme palette and the fixed core colors (status, `scrim`, Budou) as CSS
      variables on `<html>`; `src/tailwind.css` only maps them (`@theme inline`). Values live in `core/theme/`
      (`core-colors.ts`, `themes/`), never in CSS or components.
    - Budou's drawings in `apps/web/public/budou/*.svg` are both static assets and Angular templates (inlined by the
      `buddy-budou` art components so they follow the theme): no `{`, no `<style>`, no `id`; colors are
      `var(--token, oklch(...))` with the Aurora light value as fallback; an animated part never carries an SVG
      `transform` attribute (a CSS transform replaces it: wrap the shape in a plain `<g>`). After changing
      `favicon.svg`, `bun run icons` in `apps/web` re-renders `icon-192.png` / `icon-512.png`.
    - The current household (`HouseholdContextService`) stays current when it is archived, here or elsewhere: it is
      read-only (`isReadOnly`, which pages use to disable every write) and the shell shows a banner with "Unarchive"
      and "Switch household". When it is deleted elsewhere, the first active household takes over with a toast. A 409
      `HOUSEHOLD_SETUP_REQUIRED` from any call resets the setup status and goes to `/setup`
      (`setupRequiredInterceptor`); a guard that cannot reach the API leads to `/unavailable` (Budou, Retry).
    - Realtime echo: every API request carries the tab's socket id in `x-buddy-socket-id`
      (`realtimeOriginInterceptor`, `REALTIME_ORIGIN_HEADER` in contracts). The API keeps it for the request
      (`RequestOrigin`, an `AsyncLocalStorage` filled by a middleware) and the publisher copies it into
      `originSocketId`, so services never pass it along. `RealtimeService.watch` reloads on every event but toasts only
      events from other sockets. Joins are serialized and retried with a backoff on `JOIN_FAILED`; `reconnected$` emits
      once the room is joined again.
    - Component styles use emulated encapsulation: a state class set on the host is matched with `:host(.state)`
      (Budou's animations), never `.state child`.
    - Navigation: the side navigation (`core/navigation`, `buddy-side-nav`) is the app's main way around. Each entry
      is a module that opens and closes like an accordion and lists its views: the installed modules
      (`BuddyModule.views`, paths relative to the module route), then the household and the configuration pages,
      which the app declares itself (`HOUSEHOLD_NAV_MODULE`, `SETTINGS_NAV_MODULE`). The module of the current page
      opens at each navigation. It collapses to its icons (names in `HlmTooltip`, kept for screen readers) and
      remembers the collapsed state and the open modules (`SideNavState`, `BrowserStorage`). From `md` up it pushes
      the content; below `md` it stays collapsed beside the content (`ps-16`) and, once expanded, covers it over a
      `bg-scrim` that closes it, as do Escape and every navigation. `g n` collapses or expands it.
    - Date specs run with `TZ=Europe/Paris` (`vitest-base.config.ts`), ahead of the instance zone: date code must not
      depend on the browser zone. A value without `T` (`YYYY-MM`, `YYYY-MM-DD`) is a calendar value, never converted.
    - UI strings go through Transloco only; `buddyDate` (date-fns `enCA` / `frCA`) and `buddyAmount`
      (`Intl.NumberFormat`, cents) follow the active language. `localStorage` goes through `BrowserStorage` (never
      throws).
- Web feature conventions (step 9):
    - A module registers its views (`BuddyModule.views`, listed by the side navigation), its navigation shortcuts
      (`BuddyModule.shortcuts`, two keys such as `g m`, listed by `?` after the shell's own and its `g n` command)
      and what it shows on every page (`startInShell(injector)`, which lazy-loads its global banners and runs them in
      the shell's injection context). `KeyboardShortcuts` ignores keys typed in a field, in a dialog or with a
      modifier.
    - Household-scoped pages load with `householdResource()` (reloaded when the current household changes), reload on
      `RealtimeService.watch()`, update optimistically (a refused change reverts only its own fields, `revertChange`)
      and disable or hide every write while `isReadOnly()`. Background watchers (global banners, settings caches) pass
      `silent: true`, so the "updated by another session" toast only shows on the screen being looked at. "Today"
      comes from `Clock`, a signal in the instance time zone that ticks at each midnight, never from the browser.
    - The template editor saves one request at a time and sends the version its pending edits (or its auto-balance
      proposal) were based on, so a change saved elsewhere meanwhile is a `TEMPLATE_VERSION_CONFLICT`, never
      overwritten; switching household saves the pending edits to their household, then starts afresh.
    - Every form field sits in `buddy-floating-field` (`core/forms/floating-field`, on spartan `HlmField`), directly or
      through a component that uses it (`buddy-amount-input`, `buddy-inline-text-input`, `buddy-select`,
      `buddy-due-day-select`, `buddy-schedule-editor`): a short visible floating label (inside the empty field, up on
      focus, once it has a value, or always with `floated`: a date input, a select with a value), 48 px high (the
      `[data-floating-field]` rules of `src/tailwind.css`), `required` (a discreet asterisk drawn by `HlmLabel`'s
      `required` input, plus `aria-required="true"` on the control, never the HTML `required` attribute: ArkType
      validates) and a placeholder written "Ex: …" in every language, shown only while focused. A row may add a more
      precise `ariaLabel` that contains the visible label ("Amount of Rent"). Required: every name, an expense's account,
      a fixed expense's due day, the schedule and its parts. Optional: every amount, an account's note, a variable
      expense's due day. Selectors that are not form fields (the month selector) use `buddy-select` with `plain`.
    - Amounts are typed in `buddy-amount-input` (cents; committed on blur or Enter; shows the effective step while
      focused). An `ngx-mask` `separator.2` mask on its native input lets only digits and the active language's
      separators in (read with `amountSeparators`, from the same `Intl.NumberFormat` as `formatAmountForInput`), no
      minus sign, as typed or pasted; `parseAmountInput` still reads the text on commit, and the input's text goes
      through the mask (`writeValue`) when it is reset. An empty input is 0, 0 shows as an empty input with the
      localized zero as placeholder ("0.00", "0,00"), so amounts are never required. It keeps `type="text"` and
      `inputmode="decimal"`. The
      input rounds a committed amount itself, in the direction of its kind (`suggest(cents, rounding,
      ROUNDING_DIRECTIONS[kind])`: an income down, an expense, a share or a contribution up), and shows "Rounded from X
      to Y" in its live region for `ROUNDED_NOTE_DURATION_MS` (4 s), until the next keystroke or its destruction. The
      rounding comes from `MonthlyBudgetSettings` (the current household's monthly budget layer, a `householdResource`
      reloaded on `setting` events). An `AMOUNT_NOT_ROUNDED` answer (the rounding changed elsewhere meanwhile) puts the
      previous value back, shows `errors.domain.AMOUNT_NOT_ROUNDED` next to the row and reloads the settings (the
      template editor reloads the latest version, keeping the typed amounts listed). Enter moves to the next
      `[data-buddy-field]` element.
    - Settings pages: "App settings" (`/settings`, the global layer), "Household settings" (`/settings/household`, the
      current household's layer, "inherit from the app") and each module's settings (`/<module>/settings`, the module
      layer of the current household, "inherit from the household"). `buddy-rounding-setting` takes the layer
      (`{ kind: "app" | "household" | "householdModule" }`), shows what inheriting gives from the response's
      `inherited`, is disabled while the household is archived (household layers only), and previews the rewrite in
      `buddy-rounding-impact-dialog` (per household: amounts before → after, new template problems, template invalid)
      before saving.
    - Quick-add rows validate only once submitted (`applyWhen(path, () => submitted(), arkValidator(draftSchema))`),
      so an empty row that loses the focus shows no error; the draft schema refuses an empty (`null`) account, read as
      "required" by `arkErrorMessage` (the amount starts at 0). They start on the 1st (incomes and fixed expenses; a variable expense
      has no due date) with the last account used (`LastUsedAccount`, a signal persisted per household).
    - An input that resets its text (Escape, a reverted value) also writes the DOM value: a binding returning to the
      last rendered text sees no change.
    - `hlm-checkbox.writeValue` also sets the inner brain checkbox, which sets its own state after emitting
      `checkedChange`: undo a refused click with `writeValue` after the next render (`afterNextRender`).
    - Specs make a fake call fail with `apiFailure(new HttpErrorResponse(...))` (`src/testing/fake-api.ts`), replace
      the household context and the realtime service with `src/testing/fake-household-context.ts` /
      `fake-realtime.ts`, and, under fake timers, advance the timers and call `detectChanges()` instead of
      `whenStable()` (the zoneless scheduler runs on those timers).
- Migrations run in `MigrationRunner.onModuleInit`. Jobs that must run at startup against the migrated schema (the
  budget-month generation) use `onApplicationBootstrap`, which runs after every `onModuleInit`. The
  `BudgetMonthGenerationTask` registers its daily cron (`BUDGET_MONTH_JOB_TIME` in `TZ`) in the `SchedulerRegistry`
  there, then starts one run without awaiting it, so the API listens right away; a run never throws, skips while
  another one is in progress, and a failing household never stops the others.
- Unique keys among live rows use a generated `active_<scope>` column (`addActiveUniqueIndex` in `migrations/`):
  one template per household, one line per expense in a template, one share per participant and one contribution
  per paycheck occurrence in a line, one budget month per household and month. Creating a template or a budget month
  maps a concurrent duplicate on its index to 409 `CONCURRENT_UPDATE`; the other rows are only written under the
  template or budget month lock, so they never race.
- `@buddy/budget-core` takes `today` as the ES module `TZDate`, while the API compiles against the CommonJS
  declarations of `@date-fns/tz`: TypeScript sees two unrelated types (each declares its own symbol). The `Clock` port
  is typed with the ES module declaration (`import type { TZDate } from "@date-fns/tz" with { "resolution-mode":
  "import" }`, exposed as `ClockDate`), and `SystemClock` holds the only cast (`toClockDate`): pass `Clock` dates to
  budget-core as they are.
- The global `ArkValidationPipe` (`APP_PIPE`) also runs on gateway handler parameters, where `@MessageBody()` counts
  as a body and is refused. Gateway handlers read the payload with `@WsPayload()` (`src/realtime`), a custom
  decorator the pipe skips, and validate it with its contracts schema, answering in the acknowledgement.
- `household:join` refuses an invalid id or an unknown household in its acknowledgement (`joined: false`, issue code
  `NOT_FOUND`), and leaves the rooms as they were. An archived household can be joined: it is consulted read-only.
  The check goes through the `HouseholdRoomAccess` port (`src/realtime`), bound by the global
  `HouseholdContextModule`, so the realtime layer never imports the households module.
- Household events (`entity: "household"`) and global settings events (`id: "app"`) carry no `householdId`, so they go
  to the `app` room; every household-scoped event sets `householdId`, a change of a household's or household module's
  settings layer included (a household deletion publishes both). A failure while checking
  the household answers `joined: false` with the issue code `JOIN_FAILED`.
- The API never rounds an amount: it accepts or refuses it. Every income and expense write checks its amount against
  the household's effective monthly budget `amountRounding` (`MonthlyBudgetRoundingService.assertRounded(householdId,
  …, transaction)`, through `EffectiveSettingsReader`, the layers read `FOR SHARE` in the write transaction): 422
  `AMOUNT_NOT_ROUNDED` with `direction` and `suggestedCents` (rounded down for an income, up for an expense). A PATCH
  checks the amount only when it carries one. `PUT /template` checks each share or contribution whose amount differs
  from the stored one (422 `AMOUNT_NOT_ROUNDED`, rounded up); an amount left as stored is accepted as it is, so the
  old amounts of a household unarchived after a rounding change (reported as `AMOUNT_NOT_ROUNDED` template validation
  errors) never block the other edits.
- Changing a setting runs the `EffectiveSettingsChangeHooks` (registered per module id) in the same transaction, once
  per household and module whose effective settings change: the household of a household or module scope, or every
  active household whose household and module layers both inherit the key for the global layer (each locked with
  `lockWritable`); archived households are never touched. The monthly budget's `MonthlyBudgetRoundingRewriter`
  (`monthly-budget/state`) locks the template (`TemplateWriteLock` port of the template module), reads the state in
  the transaction and applies `@buddy/budget-core` `roundMonthlyBudget` (incomes down, expenses up; the shares of a
  line spread again by largest remainder in units of the step over the rounded expense when the line was balanced,
  else over their sum rounded up; the contributions of a share likewise over the share) through the
  `MonthlyBudgetRoundingAppliers` registry (monthly-budget `shared`): incomes and expenses update each amount and
  publish `updated`, the template syncs the rewritten lines and saves one version. Generated budget months are never
  touched. The rounding impact preview (`POST …/rounding-impact`) shows the same rewrite (`roundingImpact`: changes,
  template errors the rewrite creates, `templateWillBeInvalid`) for the households whose rounding changes. A reference to a participant or an account the household does not have (unknown, deleted, other household) is
  a 422 `UNKNOWN_PARTICIPANT` / `UNKNOWN_ACCOUNT`, not a 404 (which stays for the resource of the route).
- Settings scopes are `app` (global), `household:<id>` and `household:<id>:module:<id>` for an id of `MODULE_IDS`
  (contracts `settingScopeSchema`, `householdSettingScope`, `householdModuleSettingScope`, `parseSettingScope`).
  Resolution: module of the household → household → global → code defaults; the household layer carries every key.
  Routes: `GET`/`PUT /api/settings/app`, `/api/households/:householdId/settings` and
  `/api/households/:householdId/modules/:moduleId/settings` (household-scoped ones behind `HouseholdContextGuard`, so
  an archived household refuses `PUT` and the `POST …/rounding-impact` preview), each with `POST …/rounding-impact`;
  an unknown module id is a 422. The response carries `inherited` (what the more general layers give). A `PUT` body
  refuses unknown keys, writes only the keys that change, and publishes only if one did.
- Bun's `process.env` reports some unset variables (`TZ`) as present with an undefined value; `loadEnv` drops
  undefined values so defaults apply. Setting `TZ` also sets the process time zone, which is intended.
