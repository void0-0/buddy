# syntax=docker/dockerfile:1
# Buddy API image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t buddy-api .
# prune: keeps only the workspaces @buddy/api needs (contracts, budget-core) and their part of bun.lock.
# deps:  production node_modules of that subset.
# build: full install, then `turbo run build` (contracts and budget-core to dist/, then `nest build`).
# final: production node_modules + the dist/ folders, owned by root and read-only for the non-root `bun` user
#        that runs them.
# Every RUN stage runs on the build platform: its output is JavaScript, and no production dependency ships a native
# binary (none declares `os` / `cpu` in bun.lock), so a multi-arch build only copies files into each target's stage.
# A dependency with a native binary would need the deps stage moved back to the target platform.
ARG BUN_IMAGE=oven/bun:1.4.5-alpine

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS prune
WORKDIR /usr/src/app
ENV TURBO_TELEMETRY_DISABLED=1
COPY . .
# Runs the turbo version pinned in the root package.json.
RUN bunx "turbo@$(bun --print 'require("./package.json").devDependencies.turbo')" prune @buddy/api --docker

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS deps
WORKDIR /usr/src/app
COPY --from=prune /usr/src/app/out/json/ .
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @buddy/api

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS build
WORKDIR /usr/src/app
ENV TURBO_TELEMETRY_DISABLED=1
COPY --from=prune /usr/src/app/out/json/ .
RUN bun install --frozen-lockfile --ignore-scripts
COPY --from=prune /usr/src/app/out/full/ .
# Shared compiler options, extended by every workspace tsconfig; turbo prune only copies workspaces.
COPY tsconfig.base.json ./
RUN bunx turbo run build --filter=@buddy/api

FROM ${BUN_IMAGE}
ENV NODE_ENV=production
WORKDIR /usr/src/app
# Bun installs workspaces with the isolated linker: the store lives in the root node_modules/.bun and every workspace
# links into it from its own node_modules, so the whole tree keeps its layout.
COPY --from=deps /usr/src/app/ ./
COPY --from=build /usr/src/app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /usr/src/app/packages/budget-core/dist ./packages/budget-core/dist
COPY --from=build /usr/src/app/apps/api/dist ./apps/api/dist
WORKDIR /usr/src/app/apps/api
USER bun
EXPOSE 3000
# Pending migrations run at boot (DB_MIGRATE_ON_START, true by default) before the API accepts requests.
CMD ["bun", "dist/main.js"]
