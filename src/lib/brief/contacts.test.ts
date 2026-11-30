import { describe, expect, it } from "vitest";
import { CONTACT_PLACEHOLDER as X, removeContacts } from "./contacts";

/** Arabic-Indic (0x660) and Persian (0x6f0) digits, built from code points. */
const arabicIndic = (ascii: string) =>
  ascii.replace(/\d/g, (d) => String.fromCodePoint(0x660 + Number(d)));
const persian = (ascii: string) =>
  ascii.replace(/\d/g, (d) => String.fromCodePoint(0x6f0 + Number(d)));

describe("removeContacts", () => {
  it("removes and counts emails", () => {
    expect(removeContacts("כתבו ל-dana.levi+test@mail.example.co.il או ל- a_b@x.io")).toEqual({
      text: `כתבו ל-${X} או ל- ${X}`,
      emails: 2,
      phones: 0,
    });
  });

  it.each([
    ["050-1234567"],
    ["050 123 4567"],
    ["0501234567"],
    ["+972-50-123-4567"],
    ["+972 50 1234567"],
    ["(03) 123-4567"],
    ["(+972) 3.123.4567"],
    ["03.1234567"],
  ])("removes the phone number %s", (phone) => {
    expect(removeContacts(`טלפון: ${phone}, תודה`)).toEqual({
      text: `טלפון: ${X}, תודה`,
      emails: 0,
      phones: 1,
    });
  });

  it("counts Arabic-Indic and Persian digits as digits", () => {
    const arabic = removeContacts(`رقم ${arabicIndic("0501234567")} شكرا`);
    expect(arabic).toEqual({ text: `رقم ${X} شكرا`, emails: 0, phones: 1 });
    expect(removeContacts(persian("+972 50 123 4567")).phones).toBe(1);
  });

  it("two phone numbers in a row are two removals", () => {
    expect(removeContacts("0501234567 0521234567")).toEqual({
      text: `${X} ${X}`,
      emails: 0,
      phones: 2,
    });
  });

  it("an email holding digits is one email, not a phone", () => {
    expect(removeContacts("user0501234567@example.com")).toEqual({ text: X, emails: 1, phones: 0 });
  });

  it.each([
    "2025-2026",
    "5 מתוך 7",
    "16:00-18:00",
    "30.11.2026",
    "01.12.2026 10:00",
    "המחיר 1,200 ₪ או 99.90",
    "₪0.99",
    "תעודה 12345",
    "מזהה 0123",
    "08:30-09:45",
    "קבוצה 05",
    "0.5 ליטר",
    "0 1 2 3",
    "0501234567890123456", // 19 digits: a long id, not a phone
    "ID0501234567",
  ])("leaves %s alone", (text) => {
    expect(removeContacts(text)).toEqual({ text, emails: 0, phones: 0 });
  });

  it("a run that does not start with + or 0 is not a phone", () => {
    expect(removeContacts("972501234567").phones).toBe(0);
  });
});
