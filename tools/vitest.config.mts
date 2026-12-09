import { defineConfig } from "vitest/config";

/** Unit tests of the repository scripts (`bun run test:tools`). */
export default defineConfig({
    test: {
        include: ["**/*.spec.ts"],
        root: import.meta.dirname
    }
});
