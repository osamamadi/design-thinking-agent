// The ONE switch for the dev-only mock mode (DEV_MOCK=1 in .env.local). Used by server and client.
//
// Production safety: `process.env.NODE_ENV` is inlined as "production" by `next build`, so this
// returns false in every production build no matter what the environment contains, and the
// bundler can drop the mock branches. `next.config.ts` also never exposes the flag to the
// client in production, and the dev-mock API route answers 404 unless this returns true.
export function isDevMock(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return process.env.DEV_MOCK === "1" || process.env.NEXT_PUBLIC_DEV_MOCK === "1";
}
