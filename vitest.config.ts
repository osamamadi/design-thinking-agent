import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    passWithNoTests: true, // remove once the first tests land
    include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
  },
});
