// Redirect targets read from a URL must pass through here (docs/rooms-contract.md, SECURITY).
// Pure; safe for client and server code.

const BASE = "https://internal.invalid";

/**
 * `next` when it is a same-origin path: starts with exactly one "/", no "//" anywhere, no "\",
 * no control characters, no scheme. Anything else -> "/".
 */
export function safeInternalPath(next: unknown): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 2048) return "/";
  if (!next.startsWith("/") || next.includes("//") || next.includes("\\")) return "/";
  for (const char of next) {
    const point = char.codePointAt(0) ?? 0;
    if (point < 0x20 || point === 0x7f) return "/";
  }
  try {
    const url = new URL(next, BASE);
    if (url.origin !== BASE) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
