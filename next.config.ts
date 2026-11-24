import type { NextConfig } from "next";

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
