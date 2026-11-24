import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    passWithNoTests: true, // remove once the first tests land
    // evals/**/*.test.ts are the offline harness/check tests; the real evals (*.eval.ts) run
    // only through vitest.evals.config.ts (`npm run evals`).
    include: ["src/**/*.test.ts", "evals/**/*.test.ts"],
  },
});
