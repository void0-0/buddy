import { extname, normalize, resolve, sep } from "node:path";

/** Long-lived caching for files whose name changes with their content. */
export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
/** Revalidated on every use: `index.html` and the public assets whose name never changes (i18n, icons, Budou). */
export const REVALIDATE_CACHE_CONTROL = "no-cache";

/**
 * Bundles the Angular build names with a content hash: `main-4ABYVXGD.js`, `chunk-3blWN_tN.js`, `styles-3URDX2GA.css`
 * at the root, and the fonts and images it copies into `media/`.
 */
const HASHED_BUNDLE = /^(?:chunk|main|polyfills|styles|worker)-[\w-]{8}\.(?:js|css)$/u;
const HASHED_MEDIA = /^media\/[^/]+-[\w-]{8}\.\w+$/u;

/** The `Cache-Control` value of a file, from its path relative to the static root (`/` separators). */
export function cacheControlFor(relativePath: string): string {
    return HASHED_BUNDLE.test(relativePath) || HASHED_MEDIA.test(relativePath)
        ? IMMUTABLE_CACHE_CONTROL
        : REVALIDATE_CACHE_CONTROL;
}

/**
 * The absolute path of the file a URL path names inside `root`, or `undefined` when the path cannot name a file there:
 * malformed percent-encoding, a NUL byte, a backslash, or a `..` that would escape `root` (encoded or not).
 */
export function resolveStaticPath(root: string, pathname: string): string | undefined {
    let decoded: string;
    try {
        decoded = decodeURIComponent(pathname);
    } catch {
        return undefined;
    }
    if (decoded.includes("\0") || decoded.includes("\\")) {
        return undefined;
    }

    const absoluteRoot = resolve(root);
    const candidate = resolve(absoluteRoot, `.${normalize(`/${decoded}`)}`);
    if (candidate !== absoluteRoot && !candidate.startsWith(`${absoluteRoot}${sep}`)) {
        return undefined;
    }
    return candidate;
}

/**
 * Whether a request no file answers gets `index.html` (an Angular route such as `/monthly-budget/months`) rather than
 * a 404. Only `GET` and `HEAD` of a path whose last segment has no extension do: a missing `chunk-x.js` must stay a
 * 404, never HTML served as JavaScript.
 */
export function shouldServeIndex(method: string, pathname: string): boolean {
    if (method !== "GET" && method !== "HEAD") {
        return false;
    }
    const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1);
    return extname(lastSegment) === "";
}
