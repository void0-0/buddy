import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
    cacheControlFor,
    IMMUTABLE_CACHE_CONTROL,
    resolveStaticPath,
    REVALIDATE_CACHE_CONTROL,
    shouldServeIndex
} from "./static-files";

const ROOT = resolve("/srv/buddy/browser");

describe("resolveStaticPath", () => {
    it.each([
        ["/", ROOT],
        ["/index.html", join(ROOT, "index.html")],
        ["/i18n/fr.json", join(ROOT, "i18n", "fr.json")],
        ["/budou/celebrate.svg", join(ROOT, "budou", "celebrate.svg")],
        ["/media/inter%20latin.woff2", join(ROOT, "media", "inter latin.woff2")],
        ["/i18n/../index.html", join(ROOT, "index.html")]
    ])("resolves %s inside the root", (pathname, expected) => {
        expect.hasAssertions();
        expect(resolveStaticPath(ROOT, pathname)).toBe(expected);
    });

    it.each([
        ["/../secret", join(ROOT, "secret")],
        ["/%2e%2e/secret", join(ROOT, "secret")],
        ["/..%2fsecret", join(ROOT, "secret")],
        ["/i18n/%2E%2E/%2E%2E/etc/passwd", join(ROOT, "etc", "passwd")],
        ["/../browser-other/index.html", join(ROOT, "browser-other", "index.html")]
    ])("keeps %s inside the root", (pathname, expected) => {
        expect.hasAssertions();
        expect(resolveStaticPath(ROOT, pathname)).toBe(expected);
    });

    it.each([["/%E0%A4%A"], ["/index.html%00.js"], ["/..%5c..%5csecret"], ["/a\\b"]])("refuses %s", (pathname) => {
        expect.hasAssertions();
        expect(resolveStaticPath(ROOT, pathname)).toBeUndefined();
    });

    it("accepts a relative root", () => {
        expect.hasAssertions();
        expect(resolveStaticPath("dist/web/browser", "/index.html")).toBe(resolve("dist/web/browser/index.html"));
    });
});

describe("cacheControlFor", () => {
    it.each([
        ["main-4ABYVXGD.js"],
        ["chunk-3blWN_tN.js"],
        ["chunk-3Yt8rjC-.js"],
        ["styles-3URDX2GA.css"],
        ["polyfills-ABCDEFGH.js"],
        ["media/inter-latin-wght-normal-NRMW37G5.woff2"]
    ])("caches the hashed file %s for good", (path) => {
        expect.hasAssertions();
        expect(cacheControlFor(path)).toBe(IMMUTABLE_CACHE_CONTROL);
    });

    it.each([
        ["index.html"],
        ["i18n/en.json"],
        ["budou/celebrate.svg"],
        ["icon-192.png"],
        ["favicon.svg"],
        ["manifest.webmanifest"],
        ["budou/main-ABCDEFGH.js"]
    ])("revalidates %s", (path) => {
        expect.hasAssertions();
        expect(cacheControlFor(path)).toBe(REVALIDATE_CACHE_CONTROL);
    });
});

describe("shouldServeIndex", () => {
    it.each([
        ["GET", "/"],
        ["GET", "/setup"],
        ["HEAD", "/monthly-budget/months"],
        ["GET", "/monthly-budget/months/2026-12"]
    ])("serves index.html for %s %s", (method, pathname) => {
        expect.hasAssertions();
        expect(shouldServeIndex(method, pathname)).toBe(true);
    });

    it.each([
        ["GET", "/chunk-MISSING1.js"],
        ["GET", "/i18n/de.json"],
        ["POST", "/setup"],
        ["DELETE", "/"]
    ])("answers 404 for %s %s", (method, pathname) => {
        expect.hasAssertions();
        expect(shouldServeIndex(method, pathname)).toBe(false);
    });
});
