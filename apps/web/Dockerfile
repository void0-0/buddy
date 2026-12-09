# syntax=docker/dockerfile:1
# Buddy web image: the Angular app and the Bun server (server/serve.ts) that serves it and proxies /api to the API.
# Build from the repository root:
#   docker build -f apps/web/Dockerfile -t buddy-web .
# prune: keeps only the workspaces @buddy/web needs (api-client, contracts, budget-core) and their part of bun.lock.
# build: full install, then `turbo run build` (packages first, then `ng build` and the server bundle).
# final: the browser build and the bundled server only (no node_modules), owned by root and read-only for the
#        non-root `bun` user that runs them.
# The RUN stages run on the build platform (their output is static files and JavaScript), so a multi-arch build only
# copies files into each target's stage.
ARG BUN_IMAGE=oven/bun:1.4.5-alpine

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS prune
WORKDIR /usr/src/app
ENV TURBO_TELEMETRY_DISABLED=1
COPY . .
# Runs the turbo version pinned in the root package.json.
RUN bunx "turbo@$(bun --print 'require("./package.json").devDependencies.turbo')" prune @buddy/web --docker

FROM --platform=$BUILDPLATFORM ${BUN_IMAGE} AS build
WORKDIR /usr/src/app
ENV TURBO_TELEMETRY_DISABLED=1 NG_CLI_ANALYTICS=false
COPY --from=prune /usr/src/app/out/json/ .
RUN bun install --frozen-lockfile --ignore-scripts
COPY --from=prune /usr/src/app/out/full/ .
# Shared compiler options, extended by every workspace tsconfig; turbo prune only copies workspaces.
COPY tsconfig.base.json ./
RUN bunx turbo run build --filter=@buddy/web

FROM ${BUN_IMAGE}
ENV NODE_ENV=production
WORKDIR /app
# Same layout as apps/web, so STATIC_ROOT keeps its default (dist/web/browser).
COPY --from=build /usr/src/app/apps/web/dist/web/browser ./dist/web/browser
COPY --from=build /usr/src/app/apps/web/dist/server ./dist/server
USER bun
EXPOSE 8080
ENV PORT=8080 API_UPSTREAM=http://api:3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["bun", "dist/server/serve.js"]
