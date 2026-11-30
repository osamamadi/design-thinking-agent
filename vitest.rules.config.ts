// Vitest config for `npm run test:rules` only: the Firestore security rules in the emulator
// (src/**/*.emulator-test.ts). The script starts the emulator with `firebase emulators:exec`
// (project demo-dta) and sets FIRESTORE_EMULATOR_HOST; the default config never picks these up.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.emulator-test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
