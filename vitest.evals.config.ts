// Vitest config for `npm run evals` only (the default vitest.config.ts never picks up evals).
// Real mode loads GEMINI_API_KEY / GEMINI_MODEL from .env.local via loadEnv and passes only
// those two to the test; values are never printed. `--mode dry` uses a scripted provider.
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const PASSED_KEYS = ["GEMINI_API_KEY", "GEMINI_MODEL"] as const;

export default defineConfig(({ mode }) => {
  // Dry mode: `npm run evals:dry` (works in every shell; in PowerShell `npm run evals -- --mode dry`
  // loses its `--`). A bare `--dry` is rejected by the vitest CLI before anything runs.
  const dry = mode === "dry";
  const loaded = dry ? {} : loadEnv(mode, process.cwd(), "");
  const env: Record<string, string> = { EVALS_DRY: dry ? "1" : "0" };
  for (const key of PASSED_KEYS) {
    const value = loaded[key];
    if (value) env[key] = value;
  }
  return {
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    test: {
      environment: "node",
      include: ["evals/**/*.eval.ts"],
      env,
      fileParallelism: false,
      // Sequential model calls, paced, each may wait for withRetry's backoff and re-sends.
      testTimeout: 30 * 60 * 1000,
      disableConsoleIntercept: true,
    },
  };
});
