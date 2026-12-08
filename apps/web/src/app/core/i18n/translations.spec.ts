import { DomainErrorCode } from "@buddy/contracts";
import { describe, expect, it } from "vitest";

import en from "../../../../public/i18n/en.json";
import fr from "../../../../public/i18n/fr.json";

type TranslationTree = Readonly<{ [key: string]: TranslationTree | string }>;

/** Every leaf of a translation file, as `[dotted.key, value]`. */
function leaves(tree: TranslationTree, prefix = ""): [string, string][] {
    return Object.entries(tree).flatMap(([key, value]): [string, string][] =>
        typeof value === "string" ? [[`${prefix}${key}`, value]] : leaves(value, `${prefix}${key}.`)
    );
}

/** The interpolation parameters of a message, sorted. */
function parameters(value: string | undefined): string[] {
    return [...(value ?? "").matchAll(/\{\{\s*(\w+)\s*\}\}/gu)].map((match) => match[1] ?? "").toSorted();
}

const english = new Map(leaves(en));
const french = new Map(leaves(fr));

describe("translations", () => {
    it("have exactly the same keys in English and in French", () => {
        expect.hasAssertions();
        expect([...french.keys()].toSorted()).toStrictEqual([...english.keys()].toSorted());
    });

    it("never leave a message empty", () => {
        expect.hasAssertions();
        expect([...english, ...french].filter(([, value]) => value.trim() === "")).toStrictEqual([]);
    });

    it("keep the same interpolation parameters in both languages", () => {
        expect.hasAssertions();

        const mismatches = [...english].filter(([key, value]) => {
            const englishParameters = parameters(value).join(",");
            return englishParameters !== parameters(french.get(key)).join(",");
        });

        expect(mismatches).toStrictEqual([]);
    });

    it("have a message for every domain error code", () => {
        expect.hasAssertions();

        const missing = Object.values(DomainErrorCode).filter((code) => !english.has(`errors.domain.${code}`));

        expect(missing).toStrictEqual([]);
    });
});
