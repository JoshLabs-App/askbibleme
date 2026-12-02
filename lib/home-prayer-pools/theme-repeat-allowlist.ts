import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type ThemeRepeatAllowlistRow = {
  verseKey: string;
  repeatCount: number;
  reference: string;
  text: string;
};

function themeRepeatAllowlistPath(cwd: string, scopeId: string): string {
  return path.join(cwd, "data", "scripture", `${scopeId}-allowlist.tsv`);
}

export function readThemeRepeatAllowlistVerseKeys(
  cwd: string,
  scopeId: string,
): Set<string> | null {
  const filePath = themeRepeatAllowlistPath(cwd, scopeId);
  if (!existsSync(filePath)) return null;
  const raw = readFileSync(filePath, "utf8");
  const out = new Set<string>();
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const verseKey = trimmed.split("\t")[0]?.trim() ?? "";
    if (!verseKey) continue;
    out.add(verseKey);
  }
  return out;
}

function cleanCell(input: string): string {
  return String(input ?? "")
    .replace(/\s+/g, " ")
    .replace(/\t/g, " ")
    .trim();
}

export function writeThemeRepeatAllowlist(
  cwd: string,
  scopeId: string,
  rows: ThemeRepeatAllowlistRow[],
): string {
  const filePath = themeRepeatAllowlistPath(cwd, scopeId);
  mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = [
    "# Theme repeat pool allowlist",
    "# Delete a row to remove that verse from pool generation.",
    "# Columns: verseKey<TAB>repeatCount<TAB>reference<TAB>text",
    ...rows.map((row) =>
      [
        cleanCell(row.verseKey),
        String(Math.max(1, Math.floor(row.repeatCount || 0))),
        cleanCell(row.reference),
        cleanCell(row.text),
      ].join("\t"),
    ),
  ];
  writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
  return filePath;
}
