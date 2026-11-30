// Removing contact details from brief text (pure, docs/phase-5-contract.md "Contact removal").
// Emails and phone numbers are replaced with CONTACT_PLACEHOLDER and counted. A phone number is a
// run of 9-15 digits that starts with "+" or "0", with spaces, dots, dashes and parentheses
// allowed between digits. Arabic-Indic and Persian digits count as digits. Dates, times, prices,
// year ranges and short ids are left alone. Code points are compared numerically on purpose
// (no unicode escapes in regexes).

/** What the server writes in place of a removed email or phone number (stored data, Hebrew). */
export const CONTACT_PLACEHOLDER = "[פרט קשר הוסר]";

export const MIN_PHONE_DIGITS = 9;
export const MAX_PHONE_DIGITS = 15;

export interface ContactRemoval {
  text: string;
  emails: number;
  phones: number;
}

const EMAIL = /[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

const ZEROS = [0x30, 0x660, 0x6f0];
const code = (char: string | undefined) => (char === undefined ? -1 : (char.codePointAt(0) ?? -1));

export function isDigitChar(char: string | undefined): boolean {
  const c = code(char);
  return ZEROS.some((zero) => c >= zero && c <= zero + 9);
}

const isZero = (char: string | undefined) => ZEROS.includes(code(char));
const isAsciiLetter = (char: string | undefined) => /^[A-Za-z]$/.test(char ?? "");
/** Allowed between the digits of a phone number (a non-breaking space too). */
const isSeparator = (char: string | undefined) =>
  char === " " ||
  code(char) === 0xa0 ||
  char === "." ||
  char === "-" ||
  char === "(" ||
  char === ")";

/** Index of the first digit when a phone number can start at `i`, else -1. */
function phoneStart(chars: string[], i: number): number {
  const prev = chars[i - 1];
  if (isDigitChar(prev) || isAsciiLetter(prev)) return -1;
  const c = chars[i];
  if (c === "+" && isDigitChar(chars[i + 1])) return i + 1;
  if (c === "(" && chars[i + 1] === "+" && isDigitChar(chars[i + 2])) return i + 2;
  if (c === "(" && isZero(chars[i + 1])) return i + 1;
  return isZero(c) ? i : -1;
}

/** End (exclusive) of the phone number whose first digit is at `first`, or -1 if it is none. */
function phoneEnd(chars: string[], first: number): number {
  let j = first;
  let digits = 0;
  let end = -1;
  for (;;) {
    const groupStart = j;
    while (isDigitChar(chars[j])) j++;
    // "10:00": a digit group followed by a colon and a digit is a time, never part of a phone.
    if (chars[j] === ":" && isDigitChar(chars[j + 1])) break;
    if (digits + (j - groupStart) > MAX_PHONE_DIGITS) break;
    digits += j - groupStart;
    end = j;
    let k = j;
    while (isSeparator(chars[k]) && k - j < 3) k++;
    if (k === j || k - j > 2 || !isDigitChar(chars[k])) break;
    j = k;
  }
  return digits >= MIN_PHONE_DIGITS ? end : -1;
}

function removePhones(text: string): { text: string; count: number } {
  const chars = Array.from(text);
  let out = "";
  let count = 0;
  let i = 0;
  while (i < chars.length) {
    const first = phoneStart(chars, i);
    const end = first < 0 ? -1 : phoneEnd(chars, first);
    if (end < 0) {
      out += chars[i];
      i++;
      continue;
    }
    out += CONTACT_PLACEHOLDER;
    count++;
    i = end;
  }
  return { text: out, count };
}

/** Removes emails first (an address may hold digits), then phone numbers. */
export function removeContacts(text: string): ContactRemoval {
  let emails = 0;
  const withoutEmails = text.replace(EMAIL, () => {
    emails++;
    return CONTACT_PLACEHOLDER;
  });
  const phones = removePhones(withoutEmails);
  return { text: phones.text, emails, phones: phones.count };
}
