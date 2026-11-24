import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Dev-only mock mode (DEV_MOCK=1 in .env.local). Exposed to the browser only outside production,
  // so a production build can never turn it on. See src/lib/dev-mock/enabled.ts.
  env: {
    NEXT_PUBLIC_DEV_MOCK: process.env.NODE_ENV === "production" ? "" : (process.env.DEV_MOCK ?? ""),
  },
  cacheComponents: true,
  partialPrefetching: true,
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
