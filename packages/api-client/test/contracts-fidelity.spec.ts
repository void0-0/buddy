import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The generated models compared with a contract in `contracts-fidelity.ts`. */
function checkedModelNames(): string[] {
    const fidelity = readPackageFile("./contracts-fidelity.ts");
    const pairs = fidelity.slice(fidelity.indexOf("export type ContractsFidelity"), fidelity.indexOf("];"));
    return [...pairs.matchAll(/Expect<Equivalent<(\w+),/g)].map((match) => match[1] ?? "");
}

/** The model names exported by the generated `src/models.ts`. */
function generatedModelNames(): string[] {
    return [...readPackageFile("../src/models.ts").matchAll(/^export type \{ (\w+) \} from /gm)].map(
        (match) => match[1] ?? ""
    );
}

/** Reads a file of this package, relative to `test/`. */
function readPackageFile(path: string): string {
    return readFileSync(new URL(path, import.meta.url), "utf8");
}

describe("contracts-fidelity", () => {
    it("compares every generated model with its contract, once", () => {
        expect.hasAssertions();

        const generated = generatedModelNames();
        const checked = checkedModelNames();

        expect(generated.length).toBeGreaterThan(0);
        expect(checked.toSorted()).toStrictEqual(generated.toSorted());
    });
});
