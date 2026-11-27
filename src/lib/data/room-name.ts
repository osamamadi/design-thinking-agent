// Room names are unique per workshop (docs/rooms-contract-update-2.md). Pure, client-safe.

/**
 * The comparison key of a room name: Unicode NFC, inner whitespace collapsed to one space,
 * trimmed, case-folded. " BEE " and "bee" share a key; so do composed and decomposed accents.
 */
export function roomNameKey(name: string): string {
  return name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase().normalize("NFC");
}

/** True when one of `names` has the same key as `name`. */
export function isRoomNameTaken(names: Iterable<string>, name: string): boolean {
  const key = roomNameKey(name);
  for (const other of names) if (roomNameKey(other) === key) return true;
  return false;
}
