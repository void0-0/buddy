/**
 * Renders Budou's PNG icons (`public/budou/icon-192.png`, `icon-512.png`) from `public/budou/favicon.svg`:
 * `bun run icons` in apps/web. The SVG colors are CSS variables with an `oklch()` fallback (so inlined drawings follow
 * the theme); the renderer reads neither, so each `var(--token, oklch(...))` is replaced by its fallback as an sRGB hex
 * code first. Pass `--preview <dir>` to also render every drawing of `public/budou/` into `<dir>` for a visual check.
 */
import { Resvg } from "@resvg/resvg-js";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

import { oklchToHex, parseOklch } from "../src/app/core/color/oklch";

const BUDOU_DIR = join(import.meta.dir, "..", "public", "budou");
const ICON_SIZES = [192, 512] as const;
const PREVIEW_SIZE = 256;
const VARIABLE_WITH_FALLBACK = /var\(--[\w-]+,\s*(oklch\([^)]*\))\)/gu;

function renderPng(svg: string, size: number): Buffer {
    return new Resvg(toRenderableSvg(svg), { fitTo: { mode: "width", value: size } }).render().asPng();
}

function toRenderableSvg(svg: string): string {
    return svg.replaceAll(VARIABLE_WITH_FALLBACK, (match: string, fallback: string) => {
        const color = parseOklch(fallback);
        if (color === null) {
            throw new Error(`Cannot read the fallback color of ${match}`);
        }
        return oklchToHex(color);
    });
}

const favicon = readFileSync(join(BUDOU_DIR, "favicon.svg"), "utf8");
for (const size of ICON_SIZES) {
    writeFileSync(join(BUDOU_DIR, `icon-${size}.png`), renderPng(favicon, size));
}

const previewFlag = process.argv.indexOf("--preview");
const previewDir = previewFlag === -1 ? undefined : process.argv[previewFlag + 1];
if (previewDir !== undefined) {
    mkdirSync(previewDir, { recursive: true });
    for (const file of readdirSync(BUDOU_DIR).filter((name) => name.endsWith(".svg"))) {
        const svg = readFileSync(join(BUDOU_DIR, file), "utf8");
        writeFileSync(join(previewDir, `${basename(file, ".svg")}.png`), renderPng(svg, PREVIEW_SIZE));
    }
}
