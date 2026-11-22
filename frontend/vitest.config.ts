import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Separate from vite.config.ts: the React Router plugin isn't needed (or
// wanted) for unit tests.
export default defineConfig({
  resolve: {
    alias: { "~": fileURLToPath(new URL("./app", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    // bun runs vitest here; its child-process IPC lacks what the forks pool needs.
    pool: "threads",
    setupFiles: ["./app/test/setup.ts"],
    include: ["app/**/*.test.{ts,tsx}"],
    css: false,
  },
});
