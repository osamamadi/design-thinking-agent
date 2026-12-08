// Removing contact details from brief text (pure, docs/phase-5-contract.md "Contact removal",
// amended after QA 2026-11-30). Emails and phone numbers are replaced with CONTACT_PLACEHOLDER
// and counted. Phone numbers are recognised by their SHAPE, never as "any long digit run":
// - Israeli: mobile / 07X `0[57]X` + 7 digits, landline `0[2-489]` + 7 digits, `1-700` / `1-800` + 6;
// - "05" with a dash after it, then 7-8 digits in groups of 3+ (`05-1234567`);
// - `972` or `00972` without "+" followed by an Israeli number without its leading 0;
// - international: "+" and 9-15 digits.
// Between digit groups: ordinary / no-break / thin / narrow spaces, line breaks, tabs, every common dash, dots,
// parentheses, a slash right after the prefix, repeated (`050 - 123 - 4567`). Invisible direction
// marks are ignored. ASCII, Arabic-Indic, Persian and full-width digits count as digits.
// Dates, times, prices, year ranges, ISBNs and ids never match: a number must start the run (not
// follow "12." or "16:"), the first group must hold the whole prefix, and it must end the run.
// Everything here is linear in the input: every scan is bounded or never revisits a character.
// Code points are compared numerically on purpose (no invisible characters in this source).

/** What the server writes in place of a removed email or phone number (stored data, Hebrew). */
export const CONTACT_PLACEHOLDER = "[פרט קשר הוסר]";

export const MIN_INTERNATIONAL_DIGITS = 9;
export const MAX_INTERNATIONAL_DIGITS = 15;

export interface ContactRemoval {
  text: string;
  emails: number;
  phones: number;
}

const code = (char: string | undefined) => (char === undefined ? -1 : (char.codePointAt(0) ?? -1));

/** ASCII, Arabic-Indic, extended Arabic-Indic (Persian) and full-width digits. */
const ZEROS = [0x30, 0x660, 0x6f0, 0xff10];

/** The digit's value 0-9, or -1. */
export function digitValue(char: string | undefined): number {
  const c = code(char);
  for (const zero of ZEROS) if (c >= zero && c <= zero + 9) return c - zero;
  return -1;
}

export const isDigitChar = (char: string | undefined) => digitValue(char) >= 0;

/** Direction marks and zero-width characters: ignored inside a number. */
function isInvisible(char: string | undefined): boolean {
  const c = code(char);
  return (
    c === 0x200b || // zero-width space
    c === 0x200c ||
    c === 0x200d ||
    c === 0x200e || // LRM
    c === 0x200f || // RLM
    c === 0x61c || // ALM
    c === 0x2060 ||
    c === 0xfeff ||
    (c >= 0x202a && c <= 0x202e) ||
    (c >= 0x2066 && c <= 0x2069)
  );
}

function isSpace(char: string | undefined): boolean {
  const c = code(char);
  return c === 0x20 || c === 0xa0 || (c >= 0x2000 && c <= 0x200a) || c === 0x202f;
}

function isDash(char: string | undefined): boolean {
  const c = code(char);
  return (
    c === 0x2d || // hyphen-minus
    (c >= 0x2010 && c <= 0x2015) || // hyphens and dashes
    c === 0x2212 || // minus
    c === 0x5be || // Hebrew maqaf
    c === 0xfe63 ||
    c === 0xff0d
  );
}

const isAsciiLetter = (char: string | undefined) => /^[A-Za-z]$/.test(char ?? "");

/** A line break or a tab (a number split over two lines or table cells). */
const isBreak = (char: string | undefined) => char === "\n" || char === "\r" || char === "\t";

/** May stand between two digit groups (the slash only after the prefix, checked by the caller). */
const isGroupSeparator = (char: string | undefined) =>
  isSpace(char) ||
  isBreak(char) ||
  isDash(char) ||
  char === "." ||
  char === "(" ||
  char === ")" ||
  char === "/";

// ---- Emails ----

const LOCAL = /^[\p{L}\p{M}\p{N}._%+-]$/u;
const DOMAIN = /^[\p{L}\p{M}\p{N}.-]$/u;
const LETTERS = /^\p{L}{2,}$/u;
const isLocalChar = (char: string | undefined) => char !== undefined && LOCAL.test(char);
const isDomainChar = (char: string | undefined) => char !== undefined && DOMAIN.test(char);
const isAscii = (char: string | undefined) => code(char) >= 0 && code(char) < 0x80;

/** End (exclusive) of a valid domain starting at `from`, or -1. */
function domainEnd(chars: string[], from: number): number {
  let end = from;
  while (isDomainChar(chars[end])) end++;
  while (end > from && (chars[end - 1] === "." || isDash(chars[end - 1]))) end--;
  const labels = chars.slice(from, end).join("").split(".");
  if (labels.length < 2 || labels.some((label) => label === "")) return -1;
  return LETTERS.test(labels[labels.length - 1] ?? "") ? end : -1;
}

/**
 * Emails, Hebrew or other non-ASCII ones included. Scanned around each "@": the local part
 * leftwards, the domain rightwards; neither may contain "@", so every character is looked at a
 * bounded number of times. A Hebrew prefix glued with a dash ("ל-dana@x.io") is not part of it.
 */
function removeEmails(chars: string[]): { chars: string[]; count: number } {
  const out: string[] = [];
  let count = 0;
  let copied = 0; // chars[0..copied) are already in `out`
  for (let at = 0; at < chars.length; at++) {
    if (chars[at] !== "@") continue;
    let start = at;
    while (start > copied && isLocalChar(chars[start - 1])) {
      const prev = chars[start - 1];
      // "ל-dana": stop at a dash between a non-ASCII letter and an ASCII local part.
      if (isDash(prev) && isAscii(chars[start]) && !isAscii(chars[start - 2])) break;
      start--;
    }
    while (start < at && /^[._%+-]$/.test(chars[start] ?? "")) start++;
    if (start === at) continue;
    const end = domainEnd(chars, at + 1);
    if (end < 0) continue;
    for (let i = copied; i < start; i++) out.push(chars[i] ?? "");
    out.push(CONTACT_PLACEHOLDER);
    count++;
    copied = end;
    at = end - 1;
  }
  for (let i = copied; i < chars.length; i++) out.push(chars[i] ?? "");
  return { chars: out, count };
}

// ---- Phone numbers ----

/** Longest run of separators (spaces, dashes, invisible marks...) allowed between two groups. */
const MAX_SEPARATOR_RUN = 8;
const MAX_INVISIBLE_RUN = 4;
/** Digits read per candidate (enough for every shape); one longer group is an id. */
const MAX_SCAN_DIGITS = 18;
const MAX_GROUPS = 8;

interface Group {
  /** ASCII digits of the group. */
  digits: string;
  /** Index after the group's last digit. */
  end: number;
  /** The separators after the group (visible ones only). */
  after: string;
}

/** The previous visible character before `i`, skipping invisible marks (bounded). */
function before(chars: string[], i: number): { char: string | undefined; index: number } {
  let j = i - 1;
  let skipped = 0;
  while (j >= 0 && isInvisible(chars[j]) && skipped < MAX_INVISIBLE_RUN) {
    j--;
    skipped++;
  }
  return { char: chars[j], index: j };
}

/**
 * A phone number may start at `i` only when nothing numeric is glued to its left: not after a
 * digit or a Latin letter, and not after "12." / "16:" / "2025-" (a date, a time, a range).
 */
function canStart(chars: string[], i: number): boolean {
  const prev = before(chars, i);
  if (isDigitChar(prev.char) || isAsciiLetter(prev.char)) return false;
  if (prev.char === undefined || isSpace(prev.char)) return true;
  if (
    prev.char === "." ||
    prev.char === ":" ||
    prev.char === "," ||
    prev.char === "/" ||
    isDash(prev.char)
  ) {
    return !isDigitChar(before(chars, prev.index).char);
  }
  return true;
}

/**
 * Reads up to MAX_GROUPS digit groups starting at `first` (a digit), and stops once
 * MAX_SCAN_DIGITS digits were read (enough for every shape). A single group longer than that is
 * an id: no groups at all. Invisible marks inside a group are skipped. Stops at anything that is
 * not a separator followed by a digit.
 */
function readGroups(chars: string[], first: number): Group[] {
  const groups: Group[] = [];
  let i = first;
  let total = 0;
  while (groups.length < MAX_GROUPS && total < MAX_SCAN_DIGITS) {
    let digits = "";
    let end = i;
    for (;;) {
      const value = digitValue(chars[i]);
      if (value >= 0) {
        digits += String(value);
        i++;
        end = i;
        if (digits.length > MAX_SCAN_DIGITS) return [];
        continue;
      }
      // Invisible marks between two digits belong to the group.
      let k = i;
      while (isInvisible(chars[k]) && k - i < MAX_INVISIBLE_RUN) k++;
      if (k > i && isDigitChar(chars[k])) {
        i = k;
        continue;
      }
      break;
    }
    // "16:00": a group followed by a colon and a digit is a time, never part of a phone.
    if (chars[end] === ":" && isDigitChar(chars[end + 1])) return [];
    let k = end;
    let after = "";
    while (k - end < MAX_SEPARATOR_RUN && (isGroupSeparator(chars[k]) || isInvisible(chars[k]))) {
      if (!isInvisible(chars[k])) after += chars[k];
      k++;
    }
    groups.push({ digits, end, after });
    total += digits.length;
    if (k === end || !isDigitChar(chars[k])) break;
    i = k;
  }
  return groups;
}

/** Separators made of one or more dashes, maybe with spaces around them ("-", " - "). */
const isDashRun = (after: string) =>
  Array.from(after).some(isDash) && Array.from(after).every((c) => isDash(c) || isSpace(c));

/** The digits of an Israeli number written WITHOUT its leading 0 (after 972). */
const ISRAELI_TAIL = /^(?:[57]\d{8}|[2-489][1-9]\d{6})$/;

/** How many leading groups form a phone number (0 = none), given its digits and grouping. */
function phoneGroups(groups: Group[], international: boolean): number {
  const lengths: number[] = [];
  let digits = "";
  for (const g of groups) {
    digits += g.digits;
    lengths.push(digits.length);
  }
  const first = groups[0]?.digits ?? "";
  const slashAt = groups.findIndex((g) => g.after.includes("/"));
  // A slash is allowed only right after the prefix (the first group).
  const okSlash = (n: number) => slashAt < 0 || slashAt === 0 || slashAt >= n - 1;
  const exact = (count: number) => {
    const n = lengths.indexOf(count) + 1;
    return n > 0 && okSlash(n) ? n : 0;
  };
  // "+" and 9-15 digits: the longest grouping that fits.
  if (international) {
    for (let n = groups.length; n > 0; n--) {
      const len = lengths[n - 1] ?? 0;
      if (len >= MIN_INTERNATIONAL_DIGITS && len <= MAX_INTERNATIONAL_DIGITS && okSlash(n))
        return n;
    }
    return 0;
  }
  // 00 972 + an Israeli number without its 0 (the "00" international prefix, not "+").
  // (mobile: 14 digits in all, landline: 13).
  if (digits.startsWith("00972") && (first === "00" || first.length >= 5)) {
    for (const total of [14, 13]) {
      const n = exact(total);
      if (n > 0 && ISRAELI_TAIL.test(digits.slice(5, total))) return n;
    }
    return 0;
  }
  // 05X / 07X + 7 digits: the first group holds at least the three-digit prefix.
  if (/^0[57]/.test(digits) && first.length >= 3) return exact(10);
  // "05-1234567" / "05-21234567": a bare "05" with a dash after it, then 7 or 8 digits (a dash,
  // never a dot or a slash, so dates like "05.12.2026" or "05/12/26" stay).
  // Every later group holds 3+ digits, so "05-12-2026 1" (a date and a count) is not one.
  if (first === "05" && isDashRun(groups[0]?.after ?? "")) {
    const n = exact(9) || exact(10);
    return groups.slice(1, n).every((g) => g.digits.length >= 3) ? n : 0;
  }
  // 0X landline + 7 digits (a subscriber number never starts with 0).
  if (/^0[2-489][1-9]/.test(digits) && first.length >= 2) return exact(9);
  // 1-700 / 1-800 + 6 digits.
  if (/^1[78]00/.test(digits) && (first === "1" || first.length >= 4)) return exact(10);
  // 972 + an Israeli number without its 0.
  if (digits.startsWith("972") && first.length >= 3) {
    const n = exact(12);
    return n > 0 && ISRAELI_TAIL.test(digits.slice(3, 12)) ? n : 0;
  }
  return 0;
}

/** True when the number ends the numeric run (nothing like ".5", "-2026" or a letter glued on). */
function endsCleanly(chars: string[], end: number): boolean {
  let j = end;
  while (isInvisible(chars[j]) && j - end < MAX_INVISIBLE_RUN) j++;
  const next = chars[j];
  if (isAsciiLetter(next) || isDigitChar(next)) return false;
  if (next === "." || next === "," || next === ":" || isDash(next))
    return !isDigitChar(chars[j + 1]);
  return true;
}

/** The match [start, end) of a phone number whose candidate starts at `i`, or null. */
function matchPhone(chars: string[], i: number): { end: number } | null {
  if (!canStart(chars, i)) return null;
  let j = i;
  const open = chars[j] === "(";
  if (open) j++;
  const plus = chars[j] === "+";
  if (plus) j++;
  if (!isDigitChar(chars[j])) return null;
  const groups = readGroups(chars, j);
  if (groups.length === 0) return null;
  const n = phoneGroups(groups, plus);
  if (n === 0) return null;
  const end = groups[n - 1]?.end ?? -1;
  if (end < 0 || !endsCleanly(chars, end)) return null;
  // "(050-1234567)" keeps its own closing parenthesis, so the opening one stays too.
  if (open && !groups.slice(0, n - 1).some((g) => g.after.includes(")"))) return null;
  return { end };
}

/** A candidate starts with a digit, "+", or "(" before either. */
const mayStart = (chars: string[], i: number) =>
  isDigitChar(chars[i]) ||
  (chars[i] === "+" && isDigitChar(chars[i + 1])) ||
  (chars[i] === "(" && (isDigitChar(chars[i + 1]) || chars[i + 1] === "+"));

function removePhones(chars: string[]): { text: string; count: number } {
  const out: string[] = [];
  let count = 0;
  let i = 0;
  while (i < chars.length) {
    const match = mayStart(chars, i) ? matchPhone(chars, i) : null;
    if (!match) {
      out.push(chars[i] ?? "");
      i++;
      continue;
    }
    out.push(CONTACT_PLACEHOLDER);
    count++;
    i = match.end;
  }
  return { text: out.join(""), count };
}

/** Removes emails first (an address may hold digits), then phone numbers. Linear time. */
export function removeContacts(text: string): ContactRemoval {
  const emails = removeEmails(Array.from(text));
  // The placeholder holds no digits, "@" or separators that could start a phone.
  const phones = removePhones(emails.chars.flatMap((part) => Array.from(part)));
  return { text: phones.text, emails: emails.count, phones: phones.count };
}
