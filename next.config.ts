import type { NextConfig } from "next";
import { assertDevSwitchesSafe } from "./src/lib/firebase/dev-switches";

// Local end-to-end switches are dev only: `next build` / `next start` with one of them set (or one
// pointing at the real project) stops here (docs/E2E-LOCAL.md).
assertDevSwitchesSafe(process.env);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The chat route reads prompts/** at runtime with a dynamic stage file name, which the file
  // tracer cannot see, so ship the whole folder with that function (Vercel).
  outputFileTracingIncludes: {
    "/api/chat": ["./prompts/**/*.md"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
