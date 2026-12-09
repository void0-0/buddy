import { defineConfig } from "vitest/config";

/** Unit tests of the web server's pure parts (`bun run test:server`), separate from the Angular unit-test builder. */
export default defineConfig({
    test: {
        include: ["**/*.spec.ts"],
        root: import.meta.dirname
    }
});
