import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Two isolated suites:
 * - `server` runs Node-only HTTP/adapter tests under Node.
 * - `frontend` runs React component and API-client tests under jsdom.
 *
 * `maxWorkers` is capped deliberately. jsdom startup dominates this suite on Windows
 * (roughly six seconds per worker file, mostly antivirus scanning `node_modules`), and an
 * uncapped pool spawns sixteen workers at once, which starves them and trips Vitest's
 * "Timeout waiting for worker to respond" guard. Four workers keeps total runtime close
 * to the uncapped figure while making the run deterministic.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    maxWorkers: 4,
    projects: [
      {
        extends: true,
        test: {
          name: "server",
          environment: "node",
          include: ["server/**/*.test.mjs"],
        },
      },
      {
        extends: true,
        test: {
          name: "frontend",
          environment: "jsdom",
          include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"],
          css: false,
        },
      },
    ],
  },
});
