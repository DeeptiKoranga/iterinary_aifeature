import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /** Node by default — most of this codebase is pure logic and does not
     *  need a DOM. Component tests opt in with a
     *  `// @vitest-environment happy-dom` docblock, so the fast majority
     *  stays fast. */
    environment: "node",
    globals: false,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "proxy/**/*.test.ts"],
    setupFiles: ["src/test/setup.ts"],
  },
});
