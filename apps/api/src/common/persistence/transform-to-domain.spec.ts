import { describe, expect, it } from "vitest";

import { transformToDomain } from "./transform-to-domain";

class Sample {
    public archivedAt!: Date | null;
    public name!: string;

    public get label(): string {
        return this.name.toUpperCase();
    }

    public isArchived(): boolean {
        return this.archivedAt !== null;
    }
}

describe("transformToDomain", () => {
    it("builds an instance of the domain class with the given properties", () => {
        expect.hasAssertions();

        const sample = transformToDomain(Sample, { archivedAt: null, name: "home" });

        expect(sample).toBeInstanceOf(Sample);
        expect(sample.name).toBe("home");
        expect(sample.label).toBe("HOME");
        expect(sample.isArchived()).toBe(false);
    });
});
