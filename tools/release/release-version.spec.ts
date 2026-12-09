import { describe, expect, it } from "vitest";

import { parseReleaseVersion, releaseImageTags } from "./release-version";
import type { PublishedRelease } from "./release-version";

function stable(tagName: string): PublishedRelease {
    return { draft: false, prerelease: false, tagName };
}

describe("parseReleaseVersion", () => {
    it.each([
        ["v1.2.0", "1.2.0", []],
        ["1.2.0", "1.2.0", []],
        ["v0.0.1", "0.0.1", []],
        ["v10.20.30", "10.20.30", []],
        ["v1.3.0-rc.1", "1.3.0-rc.1", ["rc", "1"]],
        ["2.0.0-beta-2", "2.0.0-beta-2", ["beta-2"]]
    ])("reads %s as the image tag %s", (tagName, tag, prerelease) => {
        expect.hasAssertions();
        expect(parseReleaseVersion(tagName)).toMatchObject({ prerelease, tag });
    });

    it.each([
        ["latest"],
        ["v1.2"],
        ["1.2.0.4"],
        ["V1.2.0"],
        ["vv1.2.0"],
        ["01.2.0"],
        ["1.2.0-"],
        ["1.2.0-rc.01"],
        ["1.2.0+build.5"],
        ["1.2.0 "],
        ["99999999999999999999.0.0"],
        [""]
    ])("refuses %j", (tagName) => {
        expect.hasAssertions();
        expect(parseReleaseVersion(tagName)).toBeUndefined();
    });
});

describe("releaseImageTags", () => {
    it("strips the leading v and moves latest to the highest stable release", () => {
        expect.hasAssertions();
        expect(
            releaseImageTags({ prerelease: false, tagName: "v1.10.0" }, [stable("v1.9.0"), stable("v1.10.0")])
        ).toStrictEqual({ latest: true, version: "1.10.0" });
    });

    it("moves latest when the list does not hold the release yet", () => {
        expect.hasAssertions();
        expect(releaseImageTags({ prerelease: false, tagName: "v1.0.0" }, [])).toStrictEqual({
            latest: true,
            version: "1.0.0"
        });
    });

    it("keeps latest on a higher stable release (an older release published late)", () => {
        expect.hasAssertions();
        expect(
            releaseImageTags({ prerelease: false, tagName: "v1.2.1" }, [stable("v1.3.0"), stable("v1.2.1")])
        ).toStrictEqual({ latest: false, version: "1.2.1" });
    });

    it("compares numerically, not as text", () => {
        expect.hasAssertions();
        expect(releaseImageTags({ prerelease: false, tagName: "2.0.0" }, [stable("v10.0.0")]).latest).toBe(false);
        expect(releaseImageTags({ prerelease: false, tagName: "v1.10.0" }, [stable("v1.9.9")]).latest).toBe(true);
    });

    it("never moves latest for a prerelease, whether flagged on GitHub or by its version", () => {
        expect.hasAssertions();
        expect(releaseImageTags({ prerelease: true, tagName: "v9.0.0" }, [stable("v1.0.0")])).toStrictEqual({
            latest: false,
            version: "9.0.0"
        });
        expect(releaseImageTags({ prerelease: false, tagName: "v9.0.0-rc.1" }, [])).toStrictEqual({
            latest: false,
            version: "9.0.0-rc.1"
        });
    });

    it("ignores drafts, prereleases and tags that are not versions in the list", () => {
        expect.hasAssertions();
        expect(
            releaseImageTags({ prerelease: false, tagName: "v1.0.0" }, [
                { draft: true, prerelease: false, tagName: "v2.0.0" },
                { draft: false, prerelease: true, tagName: "v3.0.0" },
                stable("v4.0.0-rc.1"),
                stable("nightly")
            ]).latest
        ).toBe(true);
    });

    it("refuses a tag that is not a version, saying what a valid one looks like", () => {
        expect.hasAssertions();
        expect(() => releaseImageTags({ prerelease: false, tagName: "release-2026" }, [])).toThrow(
            /"release-2026" is not a version: use MAJOR\.MINOR\.PATCH/u
        );
    });
});
