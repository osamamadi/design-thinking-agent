import { describe, expect, it } from "vitest";
import { CONTACT_PLACEHOLDER as X, removeContacts } from "./contacts";

// Every special character is built from its code point, so nothing invisible hides in this file.
const ch = (code: number) => String.fromCodePoint(code);
const NBSP = ch(0xa0);
const THIN = ch(0x2009);
const NARROW = ch(0x202f);
const EN_DASH = ch(0x2013);
const EM_DASH = ch(0x2014);
const MINUS = ch(0x2212);
const MAQAF = ch(0x5be);
const LRM = ch(0x200e);
const RLM = ch(0x200f);

/** Arabic-Indic (0x660), Persian (0x6f0) and full-width (0xff10) digits from ASCII ones. */
const digitsFrom = (zero: number) => (ascii: string) =>
  ascii.replace(/\d/g, (d) => String.fromCodePoint(zero + Number(d)));
const arabicIndic = digitsFrom(0x660);
const persian = digitsFrom(0x6f0);
const fullWidth = digitsFrom(0xff10);

describe("removeContacts: emails", () => {
  it("removes and counts emails", () => {
    expect(removeContacts("כתבו ל-dana.levi+test@mail.example.co.il או ל- a_b@x.io")).toEqual({
      text: `כתבו ל-${X} או ל- ${X}`,
      emails: 2,
      phones: 0,
    });
  });

  it("removes emails with Hebrew or other non-ASCII parts", () => {
    expect(removeContacts("מייל: דנה@דוגמה.ישראל, תודה")).toEqual({
      text: `מייל: ${X}, תודה`,
      emails: 1,
      phones: 0,
    });
    expect(removeContacts("josé.müller@exämple.de.").text).toBe(`${X}.`);
  });

  it("an email holding digits is one email, not a phone", () => {
    expect(removeContacts("user0501234567@example.com")).toEqual({ text: X, emails: 1, phones: 0 });
  });

  it.each(["a@b", "@example.com", "dana@", "dana@x.1", "x @ y.com"])("leaves %s alone", (text) => {
    expect(removeContacts(text)).toEqual({ text, emails: 0, phones: 0 });
  });
});

// Each row: the text inside a sentence, and whether it is a phone number (one removal).
const PHONES: [string, string][] = [
  ["mobile, dash", "050-1234567"],
  ["mobile, spaces", "050 123 4567"],
  ["mobile, plain", "0501234567"],
  ["mobile, dots", "054.123.4567"],
  ["mobile, 3-4-3", "052 1234 567"],
  ["mobile, spaced dashes", "050 - 123 - 4567"],
  ["mobile, parentheses and dash", "(050) - 1234567"],
  ["mobile, parentheses", "(050)1234567"],
  ["mobile, no-break space", `050${NBSP}1234567`],
  ["mobile, thin spaces", `050${THIN}123${THIN}4567`],
  ["mobile, narrow no-break space", `050${NARROW}1234567`],
  ["mobile, en dash", `050${EN_DASH}1234567`],
  ["mobile, em dash", `050${EM_DASH}123${EM_DASH}4567`],
  ["mobile, minus sign", `050${MINUS}1234567`],
  ["mobile, Hebrew maqaf", `050${MAQAF}1234567`],
  ["mobile, direction marks inside", `05${LRM}0${RLM}-123${LRM}4567`],
  ["mobile, slash after the prefix", "050/1234567"],
  ["07X number", "077-1234567"],
  ["landline, dash", "03-1234567"],
  ["landline, parentheses", "(03) 123-4567"],
  ["landline, dot", "03.1234567"],
  ["landline Jerusalem", "02 6543210"],
  ["landline north", "04-8123456"],
  ["landline south", "08 9123456"],
  ["landline Sharon", "09-7654321"],
  ["1-700", "1-700-500-500"],
  ["1-800", "1-800-20-20-20"],
  ["1700 plain", "1700500500"],
  ["+972 mobile", "+972-50-123-4567"],
  ["+972 spaced", "+972 50 1234567"],
  ["+972 landline in parentheses", "(+972) 3.123.4567"],
  ["972 without plus", "972-50-123-4567"],
  ["972 plain", "972501234567"],
  ["international US", "+1 (555) 123-4567"],
  ["international UK", "+44 20 7946 0958"],
  ["Arabic-Indic digits", arabicIndic("050-1234567")],
  ["Persian digits", persian("+972 50 123 4567")],
  ["full-width digits", fullWidth("050-1234567")],
  ["bare 05 prefix with a dash", "05-1234567"],
  ["bare 05 prefix, spaced dash", "05 - 1234567"],
  ["bare 05 prefix, 8 digits", "05-21234567"],
  ["bare 05 prefix, groups", "05-123-4567"],
  ["00972 plain", "00972501234567"],
  ["00-972 with dashes", "00-972-50-123-4567"],
  ["00 972 spaced landline", "00 972 3 1234567"],
  ["00972 grouped", "00972-52-1234567"],
  ["mobile over two lines", "050\n1234567"],
  ["mobile over CRLF lines", "050\r\n123\r\n4567"],
  ["mobile with tabs", "050\t123\t4567"],
  ["landline with a tab", "03\t1234567"],
];

const NOT_PHONES: [string, string][] = [
  ["date with dots", "30.11.2026"],
  ["date with a leading zero", "05.12.2026"],
  ["ISO date", "2026-12-05"],
  ["short date", "5/12/26"],
  ["short date with a leading zero", "05/12/26"],
  ["date range", "05.03.2026-07.03.2026"],
  ["another date range", "30.09.2026-02.10.2026"],
  ["date next to a count", "05.11.2026 12 משתתפים"],
  ["date glued to a Hebrew prefix", "ב30.05.2026 150 איש"],
  ["date and time", "01.12.2026 10:00"],
  ["time range", "16:00-18:00"],
  ["early time range", "08:30-09:45"],
  ["time and year range", "בשעה 16:00 2025-2026"],
  ["times with dots", "09.00 12.00 14.00"],
  ["year range", "2025-2026"],
  ["count", "5 מתוך 7"],
  ["price", "המחיר 1,200 ₪ או 99.90"],
  ["small price", "₪0.99"],
  ["id", "תעודה 12345"],
  ["short id with a zero", "מזהה 0123"],
  ["group number", "קבוצה 05"],
  ["decimal", "0.5 ליטר"],
  ["single digits", "0 1 2 3"],
  ["19-digit id", "0501234567890123456"],
  ["id glued to letters", "ID0501234567"],
  ["ISBN-13", "978-965-07-1234-5"],
  ["ISBN-10", "0-306-40615-2"],
  ["landline with a 0 subscriber", "03-0123456"],
  ["too short mobile", "050-123456"],
  ["too long mobile", "050-12345678"],
  ["972 with a bad number", "972-12-345-6789"],
  ["plus and too few digits", "+12 345 67"],
  ["phone glued to a decimal", "0501234567.5"],
  ["date with dashes and a leading 05", "05-12-2026"],
  ["dashed date and a count", "05-12-2026 1 מתוך 7"],
  ["dashed date with a 3-digit group", "05-123-26"],
  ["bare 05, too short", "05-123456"],
  ["bare 05, too long", "05-123456789"],
  ["bare 05 with a dot (a date shape)", "05.1234567"],
  ["00972 with a bad number", "00-972-12-345-6789"],
  ["00972 too short", "0097250123"],
  ["00 and another country", "00441234567890"],
  ["years over two lines", "2025\n2026"],
  ["date and time over two lines", "05.12.2026\n16:00"],
  ["date and count over two lines", "05.11.2026\n12 משתתפים"],
  ["ids in table cells", "תעודה\t12345\t0123"],
  ["ISBN over two lines", "978-965\n07-1234-5"],
  ["prices in table cells", "99.90\t1,200\t₪0.99"],
];

describe("removeContacts: phone numbers", () => {
  it.each(PHONES)("removes a phone number (%s)", (_label, phone) => {
    expect(removeContacts(`טלפון: ${phone}, תודה`)).toEqual({
      text: `טלפון: ${X}, תודה`,
      emails: 0,
      phones: 1,
    });
  });

  it.each(NOT_PHONES)("leaves %s alone", (_label, text) => {
    expect(removeContacts(text)).toEqual({ text, emails: 0, phones: 0 });
    expect(removeContacts(`נפגשנו ${text} וזהו`).phones).toBe(0);
  });

  it("has at least 40 table cases", () => {
    expect(PHONES.length + NOT_PHONES.length).toBeGreaterThanOrEqual(40);
  });

  it("removes a phone glued to a Hebrew prefix or after a colon", () => {
    expect(removeContacts("ל-050-1234567").text).toBe(`ל-${X}`);
    expect(removeContacts("טלפון:0501234567").text).toBe(`טלפון:${X}`);
    expect(removeContacts(`ב${MAQAF}03-1234567`).text).toBe(`ב${MAQAF}${X}`);
  });

  it("two phone numbers in a row are two removals", () => {
    expect(removeContacts("0501234567 0521234567")).toEqual({
      text: `${X} ${X}`,
      emails: 0,
      phones: 2,
    });
    expect(removeContacts("050-1234567, 03-7654321").phones).toBe(2);
  });

  it("leaves the dates and times next to a phone number intact", () => {
    expect(removeContacts("ב-05.12.2026 בשעה 16:00 התקשרו ל-050-1234567 (2025-2026)")).toEqual({
      text: `ב-05.12.2026 בשעה 16:00 התקשרו ל-${X} (2025-2026)`,
      emails: 0,
      phones: 1,
    });
  });

  it("an opening parenthesis without a closing one inside stays", () => {
    expect(removeContacts("(050-1234567)").text).toBe(`(${X})`);
  });
});

describe("removeContacts: linear time", () => {
  // The raw body is capped at 64 KiB, so no field is ever longer than this.
  const N = 64 * 1024;
  const BUDGET_MS = 1_500;
  const inputs: [string, string][] = [
    ["letters (email local part scan)", "a".repeat(N)],
    ["letters with @ at the end", `${"a.".repeat(N / 2)}@`],
    ["many @", "a@".repeat(N / 2)],
    ["digits", "0".repeat(N)],
    ["zeros and spaces", "0 ".repeat(N / 2)],
    ["zeros and dashes", "0-".repeat(N / 2)],
    ["phone-like groups", "050 ".repeat(N / 4)],
    ["direction marks", `0${LRM}`.repeat(N / 2)],
    ["many phones", "050-1234567 ".repeat(N / 12)],
  ];

  it.each(inputs)("handles 64K of %s quickly", (_label, text) => {
    const started = performance.now();
    removeContacts(text);
    expect(performance.now() - started).toBeLessThan(BUDGET_MS);
  });
});
