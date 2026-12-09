/**
 * Image tags of a GitHub release: the version (the release tag without its leading `v`) and whether `latest` moves to
 * it. `latest` only moves forward, to a stable release whose version is the highest of every published stable release.
 */

/** A published release, as the GitHub API lists it. */
export interface PublishedRelease {
    readonly draft: boolean;
    readonly prerelease: boolean;
    readonly tagName: string;
}

/** What to publish for one release. */
export interface ReleaseImageTags {
    /** Whether `latest` moves to this release's image. */
    readonly latest: boolean;
    /** The version tag of the image. */
    readonly version: string;
}

/** A release version: `MAJOR.MINOR.PATCH`, with an optional prerelease (`-rc.1`). Build metadata is refused. */
export interface ReleaseVersion {
    readonly major: number;
    readonly minor: number;
    readonly patch: number;
    /** Prerelease identifiers (`["rc", "1"]`), empty for a stable version. */
    readonly prerelease: readonly string[];
    /** The version as an image tag (`1.2.0`, `1.3.0-rc.1`). */
    readonly tag: string;
}

/** SemVer 2.0.0 without build metadata (an image tag cannot hold `+`), with an optional leading `v`. */
const RELEASE_TAG =
    /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?$/u;

/** Compares two stable versions: negative, zero or positive like `Array.prototype.sort`. */
export function compareStableVersions(left: ReleaseVersion, right: ReleaseVersion): number {
    return left.major - right.major || left.minor - right.minor || left.patch - right.patch;
}

/** Whether a version has no prerelease part. */
export function isStable(version: ReleaseVersion): boolean {
    return version.prerelease.length === 0;
}

/** Parses a release tag (`v1.2.0`, `1.2.0`, `v1.3.0-rc.1`), or `undefined` when it is not a release version. */
export function parseReleaseVersion(tagName: string): ReleaseVersion | undefined {
    const match = RELEASE_TAG.exec(tagName);
    if (match === null) {
        return undefined;
    }
    const [, major = "", minor = "", patch = "", prerelease] = match;
    const tag = tagName.startsWith("v") ? tagName.slice(1) : tagName;
    // Each part must stay a safe integer to compare correctly.
    const numbers = [major, minor, patch].map(Number);
    if (numbers.some((value) => !Number.isSafeInteger(value))) {
        return undefined;
    }
    return {
        major: Number(major),
        minor: Number(minor),
        patch: Number(patch),
        prerelease: prerelease === undefined ? [] : prerelease.split("."),
        tag
    };
}

/**
 * The image tags of a release. Throws when its tag is not a release version. A prerelease (flagged on GitHub or with a
 * prerelease version) never moves `latest`; a stable release moves it when no published stable release is higher
 * (equal counts, so the release itself in the list does not block it). Drafts, prereleases and tags that are not
 * versions in the list are ignored.
 */
export function releaseImageTags(
    release: { readonly prerelease: boolean; readonly tagName: string },
    published: readonly PublishedRelease[]
): ReleaseImageTags {
    const version = parseReleaseVersion(release.tagName);
    if (version === undefined) {
        throw new Error(
            `Release tag "${release.tagName}" is not a version: use MAJOR.MINOR.PATCH, optionally with a leading v and a prerelease (v1.2.0, 1.3.0-rc.1).`
        );
    }
    if (release.prerelease || !isStable(version)) {
        return { latest: false, version: version.tag };
    }
    const higher = published
        .filter((candidate) => !candidate.draft && !candidate.prerelease)
        .map((candidate) => parseReleaseVersion(candidate.tagName))
        .some(
            (candidate) =>
                candidate !== undefined && isStable(candidate) && compareStableVersions(candidate, version) > 0
        );
    return { latest: !higher, version: version.tag };
}
