#!/usr/bin/env sh
# Regenerates the OpenAPI document and packages/api-client, then fails if the committed client differs from the
# generated one: `bun run check:generated`.
set -eu
cd "$(git rev-parse --show-toplevel)"

GENERATED_DIR="packages/api-client/src"

# --force skips the turbo cache, so both documents are really regenerated from the current API sources.
bunx turbo run generate:openapi --filter=@buddy/api-client --force --output-logs=errors-only

if ! git --no-pager diff --exit-code --stat -- "$GENERATED_DIR"; then
    echo "error: $GENERATED_DIR differs from the generated client. Run \`bun run generate:openapi\` and commit the result." >&2
    exit 1
fi

UNTRACKED="$(git ls-files --others --exclude-standard -- "$GENERATED_DIR")"
if [ -n "$UNTRACKED" ]; then
    echo "$UNTRACKED" >&2
    echo "error: $GENERATED_DIR has generated files that are not committed. Run \`bun run generate:openapi\` and commit them." >&2
    exit 1
fi

echo "$GENERATED_DIR is up to date."
