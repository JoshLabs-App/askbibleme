#!/usr/bin/env node
/**
 * 将 data/bible/info-edition-v1-published.json 按书卷拆分为 66 个小静态分片：
 * public/read/info-edition/{BOOK}.json（单卷 ~20–60 KB，Web 首屏按需秒拉，免加载 20MB 整库 JSON）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "data", "bible", "info-edition-v1-published.json");
const OUT_DIR = path.join(ROOT, "public", "read", "info-edition");

if (!fs.existsSync(SRC)) {
  console.log("[split-info-edition] source not found, skipping");
  process.exit(0);
}

const raw = JSON.parse(fs.readFileSync(SRC, "utf8"));
const entries = raw.chapters || raw.items || raw;
const byBook = new Map();

for (const [k, val] of Object.entries(entries)) {
  if (!val || typeof val !== "object") continue;
  const parts = k.split(":");
  const bookId = String(val.bookId || parts[0] || "").toUpperCase();
  const chapter = String(val.chapter || parts[1] || "");
  const roleId = String(val.roleId || parts[2] || "info_edition_v1");
  const md = typeof val.markdown === "string" ? val.markdown : null;
  if (!bookId || !chapter || !md) continue;

  let bookObj = byBook.get(bookId);
  if (!bookObj) {
    bookObj = {};
    byBook.set(bookId, bookObj);
  }
  if (!bookObj[chapter]) bookObj[chapter] = {};
  if (roleId === "role_356f0ffb") bookObj[chapter].exploreMarkdown = md;
  else if (roleId === "role_guide_v2_en") bookObj[chapter].exploreEnMarkdown = md;
  else if (roleId === "info_edition_v1") bookObj[chapter].infoMarkdown = md;
  else if (roleId === "info_edition_v1_en") bookObj[chapter].infoEnMarkdown = md;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
let written = 0;
for (const [bookId, data] of byBook.entries()) {
  const dst = path.join(OUT_DIR, `${bookId}.json`);
  const content = JSON.stringify(data) + "\n";
  if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== content) {
    fs.writeFileSync(dst, content, "utf8");
    written++;
  }
}
console.log(`[split-info-edition] ok: ${byBook.size} books (${written} updated)`);
