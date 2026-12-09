/**
 * Prints the image tags of the release that triggered the workflow, as `name=value` lines for `$GITHUB_OUTPUT`:
 * `version` (the tag without its leading `v`) and `latest` (`true` or `false`, see `release/release-version.ts`).
 *
 *   RELEASE_TAG=v1.2.0 RELEASE_PRERELEASE=false bun tools/release-image-tags.ts releases.json
 *
 * `releases.json` holds the published releases as JSON lines of `{ "tag_name", "draft", "prerelease" }` (the output of
 * `gh api --paginate repos/<owner>/<repo>/releases --jq '.[] | {tag_name, draft, prerelease}'`). Without it, only the
 * version is checked and `latest` is not printed.
 */
import { readFileSync } from "node:fs";

import { releaseImageTags } from "./release/release-version";
import type { PublishedRelease } from "./release/release-version";

interface ApiRelease {
    readonly draft: boolean;
    readonly prerelease: boolean;
    readonly tag_name: string;
}

function fail(message: string): never {
    process.stderr.write(`error: ${message}\n`);
    process.exit(1);
}

function readPublished(path: string): PublishedRelease[] {
    return readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.trim().length > 0)
        .map((line) => {
            const release = JSON.parse(line) as ApiRelease;
            return { draft: release.draft, prerelease: release.prerelease, tagName: release.tag_name };
        });
}

const tagName = process.env.RELEASE_TAG ?? "";
const prereleaseFlag = process.env.RELEASE_PRERELEASE ?? "";
if (prereleaseFlag !== "true" && prereleaseFlag !== "false") {
    fail(`RELEASE_PRERELEASE must be "true" or "false", got "${prereleaseFlag}".`);
}
const releasesPath = process.argv[2];

try {
    const published = releasesPath === undefined ? [] : readPublished(releasesPath);
    const tags = releaseImageTags({ prerelease: prereleaseFlag === "true", tagName }, published);
    process.stdout.write(`version=${tags.version}\n`);
    if (releasesPath !== undefined) {
        process.stdout.write(`latest=${String(tags.latest)}\n`);
    }
} catch (error) {
    fail(error instanceof Error ? error.message : String(error));
}
