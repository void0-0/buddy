# Buddy

Buddy is a self-hosted budget app for households. One instance manages several households, each with its own
participants, and plans who pays what, from which paycheck, every month.

Meet **Budou** (pronounced _"Bah-doo"_), Buddy's mascot: an orange tuxedo cat in a bow tie, who keeps a close eye on
every cent. He shows up in empty states, warns you when a template does not add up, and celebrates fully paid months.

> [!WARNING]
> **Buddy has no authentication.** Anyone who can reach it can read and change every household's budget. Do not expose
> it to the internet. Keep it on a trusted LAN, or put it behind your own authentication proxy or VPN.

## Features

The first module is the **monthly budget**:

- **Households and participants**: several households per instance, each with its own participants and accounts
  (where the money of each expense goes). Archive a household to keep it read-only.
- **Incomes**: monthly or every-two-weeks paychecks per participant. A month with a third biweekly paycheck shows it as
  unallocated surplus.
- **Expenses**: fixed expenses with a due day, and variable expenses with or without one.
- **Template**: plans each participant's share of every expense, and the paycheck that funds it. An optional
  **auto-balance** drafts it for you (pro rata of incomes or equal shares), keeping the amounts you set by hand.
- **Months**: each budget month is a snapshot of the template, grouped by paycheck, with one checkbox per transfer. The
  next month is generated automatically a few days before the current one ends.
- **Rounding rules**: amounts are exact to the cent by default; a setting (for the whole app, one household or one
  module of a household) can require whole dollars, even dollars or multiples of 5 dollars. Typed amounts are rounded
  as you enter them (incomes down, expenses up), and changing the setting rounds the existing amounts of the households
  it applies to, after showing you what changes.
- **Real time**: changes made in one browser tab show up in every other tab, without reloading.
- English and French, light and dark mode, keyboard shortcuts, mobile-friendly.

## Self-hosting with Docker Compose

Buddy runs as three containers: MySQL 8.4, the API and the web app. Only the web app publishes a port; it serves the
interface and forwards `/api` (HTTP and WebSocket) to the API on the private compose network.

### 1. Configure

Download [`docker-compose.yml`](docker-compose.yml) and [`.env.example`](.env.example) into an empty folder (or clone
the repository), then create your `.env`:

```bash
cp .env.example .env
```

Edit `.env`:

- replace every `change-me` with a strong password (`DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`), for example the output of
  `openssl rand -base64 24`;
- set `TZ` (an IANA time zone, such as `America/Toronto`) and `CURRENCY` (an ISO 4217 code, such as `CAD`);
- change `WEB_PORT` if port `8080` is taken on the host.

`.env` holds your passwords: keep it out of version control and readable only by you (`chmod 600 .env`).

`DB_NAME`, `DB_USER` and `DB_PASSWORD` also create the database and its user, but only on the first start, when the data
volume is empty. Changing them later does not change MySQL: make the same change in MySQL by hand (for example
`ALTER USER` for the password), or the API can no longer connect.

Docker Compose gives variables of your shell priority over `.env`: an exported `TZ` or `PORT`, for example, silently
replaces the value in `.env`. Check what Compose will use with `docker compose config`, and run Compose from a shell
without those variables (or `unset` them) when they differ.

### 2. Start

```bash
docker compose pull
docker compose up -d
```

Open `http://localhost:8080` (or your `WEB_PORT`) on the machine running Docker. A fresh instance opens the setup page
to create the first household.
The API applies its database migrations at startup, before it accepts requests.

To build the images from a checkout instead of pulling them: `docker compose up -d --build`.

### Opening Buddy to your network

By default the web app is published on `127.0.0.1` only: other devices cannot reach it. To use Buddy from phones and
other computers on your LAN, set `WEB_BIND=0.0.0.0` in `.env` (or the host's LAN address), then
`docker compose up -d`, and open `http://<host address>:8080`.

Before you do, remember that **Buddy has no authentication**: anyone who can reach that port can read and change every
budget. Docker publishes ports through its own firewall rules, which **bypass host firewalls such as ufw or
firewalld**, so a "deny" rule on the host does not protect the port. Only open it on a network you trust, or keep the
default and put your own authentication proxy or VPN in front of it.

### Image tags

The images are published to the GitHub Container Registry for `linux/amd64` and `linux/arm64`:

- `ghcr.io/void0-0/buddy-api`
- `ghcr.io/void0-0/buddy-web`

Each release is tagged with its version, without the release's leading `v` (release `v1.2.0` gives the image tag
`1.2.0`). `latest` points to the highest stable version: it never moves to a prerelease (such as `1.3.0-rc.1`), nor back
to an older version published later. `BUDDY_VERSION` in `.env` picks the tag of both images (`latest` by default). Pin a
version (for example `BUDDY_VERSION=1.2.0`) to upgrade only when you decide to.

### Upgrading

1. Back up the database (see below).
2. Set `BUDDY_VERSION` to the new version (or keep `latest`).
3. Pull and restart:

    ```bash
    docker compose pull
    docker compose up -d
    ```

The API migrates the database schema when it starts. Read the release notes before upgrading across several versions.

### Data and backups

All data lives in MySQL, in the `db-data` named volume (`buddy_db-data` with the default project name). It survives
`docker compose down` and upgrades; `docker compose down -v` **deletes it**.

Back up with a logical dump, for example every night:

```bash
docker compose exec -T db sh -c 'exec mysqldump --single-transaction --no-tablespaces -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' > buddy-$(date +%F).sql
```

Restore with the API and the web app stopped, so nothing writes during the restore, then start them again:

```bash
docker compose stop web api
docker compose exec -T db sh -c 'exec mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < buddy-2026-01-31.sql
docker compose start api web
```

Keep dumps off the host (another disk, another machine), and test a restore from time to time.

### Configuration reference

`.env.example` documents every variable. The API settings are:

| Variable                        | Default           | Meaning                                                                     |
| ------------------------------- | ----------------- | --------------------------------------------------------------------------- |
| `TZ`                            | `America/Toronto` | Time zone of every calendar computation (today, months, job time).          |
| `CURRENCY`                      | `CAD`             | ISO 4217 currency of every amount.                                          |
| `BUDGET_MONTH_LEAD_DAYS`        | `3`               | Days before the end of a month from which the next one is generated.        |
| `BUDGET_MONTH_JOB_TIME`         | `04:00`           | Time of day (`HH:mm`, in `TZ`) of the daily generation job.                 |
| `DB_HOST` / `DB_PORT`           | `db` / `3306`     | MySQL server: keep the bundled `db` service.                                |
| `DB_NAME` / `DB_USER`           | `buddy`           | Database and user, created by the `db` service on its first start only.     |
| `DB_PASSWORD`                   | (required)        | Password of `DB_USER`.                                                      |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | `true`            | Lets the API fetch the MySQL RSA key over plain TCP (private network only). |
| `DB_MIGRATE_ON_START`           | `true`            | Applies pending migrations at startup.                                      |
| `PORT`                          | `3000`            | API port inside the compose network.                                        |

## Development

Requirements: [Bun](https://bun.sh) (the version in `package.json` `packageManager`), Docker (for the local MySQL
8.4 database, or your own MySQL 8.4 server), and [gitleaks](https://github.com/gitleaks/gitleaks#installing) for the
pre-commit hook.

```bash
bun install
cp apps/api/.env.example apps/api/.env   # then set DB_PASSWORD (and DB_PORT if 3306 is taken on your machine)
(cd apps/api && docker compose up -d)    # persistent MySQL on 127.0.0.1:DB_PORT, configured from apps/api/.env
bun run start:dev                         # API on :3000, web app on :4200 (proxies /api to the API)
```

`apps/api/docker-compose.yml` creates the database and its user from `DB_NAME`, `DB_USER` and `DB_PASSWORD` on the
first start of its `buddy-dev_db-data` volume only. `docker compose down` keeps the data; `docker compose down -v`
erases it (needed after changing those three variables).

Checks, all run from the repository root (CI runs the same ones):

```bash
bun run test              # vitest unit tests
bun run lint              # oxlint, type-aware
bun run format:check      # oxfmt (bun run format to fix)
bun run build             # every package and app
bun run test:tools        # tests of the repository scripts (tools/)
bun run check:guards      # project rules: no .env, no console.log, pure budget-core, i18n keys, ArkType, date-fns
bun run check:generated   # the committed API client matches the API
bun run generate:openapi  # regenerates packages/api-client after an API change
```

### Repository layout

| Path                   | Holds                                                                            |
| ---------------------- | -------------------------------------------------------------------------------- |
| `apps/api`             | NestJS API (Sequelize, MySQL, socket.io), run by Bun.                            |
| `apps/web`             | Angular app, and `server/serve.ts`, the Bun server of its image.                 |
| `packages/contracts`   | ArkType schemas shared by the API and the web app.                               |
| `packages/budget-core` | Pure TypeScript business rules of the monthly budget, shared by API and web app. |
| `packages/api-client`  | Typed API client generated from the OpenAPI document (committed, never edited).  |
| `tools`                | Repository scripts (project guards, generated-client check, lint shims).         |
| `.github`              | CI workflows and the shared setup action.                                        |

### Branches and releases

- `main` is production: what is released.
- `dev` is the integration branch. Each change is a branch from `dev` and a pull request back to `dev`; pull requests
  run the secrets scan and the quality checks.
- Publishing a GitHub release from `main` builds and pushes both images, tagged with the release version (without its
  leading `v`); `latest` moves only to the highest stable release.

## License

Buddy is released under the [MIT License](LICENSE).
