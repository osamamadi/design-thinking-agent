// Client-generated ids (conversation and message ids are created before the first request).
// Same alphabet and length as Firestore auto-ids; uses Web Crypto (browser and Node 20+).

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 20;
/** What the API accepts as a conversation/message id: safe as a single Firestore path segment. */
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function newId(): string {
  const bytes = new Uint8Array(ID_LENGTH);
  crypto.getRandomValues(bytes);
  let id = "";
  // 256 % 62 bias is negligible for ids; this is not used for secrets.
  for (const byte of bytes) id += ALPHABET[byte % ALPHABET.length];
  return id;
}

export function isValidId(value: unknown): value is string {
  return typeof value === "string" && ID_PATTERN.test(value);
}

/** The companion reply to a student message has a derived id, so saving it is idempotent. */
export function companionMessageId(studentMessageId: string): string {
  return `${studentMessageId}_r`;
}
