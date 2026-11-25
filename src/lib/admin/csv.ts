// CSV writing for the research exports (pure). RFC 4180 quoting, CRLF rows, a UTF-8 BOM so
// Excel opens Hebrew correctly, and a guard against spreadsheet formula injection.

/** Excel reads a UTF-8 file as UTF-8 only when it starts with a BOM. */
export const UTF8_BOM = "﻿";

const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** One cell: formula guard (leading `'`), then quoted with doubled quotes when needed. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export type CsvRow = readonly (string | number | boolean | null | undefined)[];

/** Header + rows, CRLF separated, with a trailing CRLF. No BOM (see `withBom`). */
export function toCsv(header: readonly string[], rows: readonly CsvRow[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function withBom(csv: string): string {
  return csv.startsWith(UTF8_BOM) ? csv : UTF8_BOM + csv;
}

/** ASCII-only file name part: `[a-z0-9-]`, at most 40 chars; `fallback` when nothing is left. */
export function asciiSlug(value: string, fallback: string): string {
  const slug = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || fallback;
}
