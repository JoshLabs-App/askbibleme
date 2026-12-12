#!/usr/bin/env node
/**
 * 章末伴读（查到提问 / 听到讲道）数据一致性检查（D-380）。发布前、发布后都跑，任何一项不对就非零退出。
 *
 *   node scripts/check-companion-data.mjs                     # 索引完整 + 两端 App 自带索引一致 + 已拆分片与索引逐章一致
 *   node scripts/check-companion-data.mjs --require-shards    # 同上，且 public/read/companion/ 必须有全部 66 卷
 *   node scripts/check-companion-data.mjs --live https://askbible.me [--rev 20261212-abc1234]
 *                                                             # 发布后：线上 66 卷逐卷与本次索引一致，且原生壳跨域取数能过（含 304 回源）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BIBLE_BOOKS } from "../workers/askbible-edge/src/route-meta.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_FILE = path.join(ROOT, "data", "companion", "companion-index.json");
const NATIVE_COPIES = [
  path.join(ROOT, "apps", "askbible-android", "app", "src", "main", "assets", "companion-index.json"),
  path.join(ROOT, "apps", "askbible-ios", "AskBible", "Resources", "companion-index.json"),
];
const SHARD_DIR = path.join(ROOT, "public", "read", "companion");
const NT_FIRST = "MAT";
const PACK_ORIGIN = "https://pack.askbible.local";

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const errors = [];
const fail = (msg) => errors.push(msg);

function loadIndex() {
  if (!fs.existsSync(INDEX_FILE)) {
    console.error(`[companion-data] 缺少 ${path.relative(ROOT, INDEX_FILE)}`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(INDEX_FILE, "utf8"));
}

function slicesByBook(chapters) {
  const byBook = new Map();
  for (const [key, val] of Object.entries(chapters)) {
    const [bookId, ch] = key.split(".");
    if (!byBook.has(bookId)) byBook.set(bookId, {});
    byBook.get(bookId)[ch] = val;
  }
  return byBook;
}

function checkIndex(index) {
  const chapters = index?.chapters || {};
  const bookIds = Object.keys(BIBLE_BOOKS);
  const ntStart = bookIds.indexOf(NT_FIRST);
  let expected = 0;
  let tdChapters = 0;
  for (const [i, bookId] of bookIds.entries()) {
    const total = BIBLE_BOOKS[bookId].chapters;
    expected += total;
    for (let c = 1; c <= total; c++) {
      const key = `${bookId}.${c}`;
      const entry = chapters[key];
      if (!entry) {
        fail(`索引缺 ${key}`);
        continue;
      }
      if (!entry.cd?.t || !entry.cd?.qs?.length) fail(`${key} 查到主题或提问为空`);
      const td = entry.td;
      if (td) {
        if (!Array.isArray(td.ls) || td.ls.length === 0) fail(`${key} 听到讲道列表为空`);
        else tdChapters++;
        for (const ls of td.ls || []) {
          if (!ls?.k || !ls?.t) fail(`${key} 有讲道缺编号或标题`);
          if (!/^https:\/\/[^/\s]+\//.test(String(ls?.u || ""))) fail(`${key} 讲道「${ls?.t || ls?.k}」音频地址不是 https`);
        }
        if (Number(td.total) < (td.ls || []).length) fail(`${key} 讲道总数小于列表条数`);
      } else if (i >= ntStart) {
        fail(`${key} 新约章节没有听到讲道`);
      }
    }
  }
  const extra = Object.keys(chapters).filter((k) => {
    const [b, c] = k.split(".");
    return !BIBLE_BOOKS[b] || !(Number(c) >= 1 && Number(c) <= BIBLE_BOOKS[b].chapters);
  });
  if (extra.length) fail(`索引里有不存在的章节：${extra.slice(0, 5).join("、")}${extra.length > 5 ? " …" : ""}`);
  console.log(`[companion-data] 索引 ${Object.keys(chapters).length}/${expected} 章，听到讲道覆盖 ${tdChapters} 章`);
}

function checkNativeCopies(raw) {
  for (const file of NATIVE_COPIES) {
    if (!fs.existsSync(file)) continue;
    if (fs.readFileSync(file, "utf8") !== raw) {
      fail(`${path.relative(ROOT, file)} 与 data/companion/companion-index.json 不一致（跑 node scripts/gen-companion-index.mjs --remote 同步）`);
    }
  }
}

function checkShards(byBook, required) {
  if (!fs.existsSync(SHARD_DIR)) {
    if (required) fail("public/read/companion/ 不存在（先跑 node scripts/gen-companion-index.mjs --emit-public）");
    return;
  }
  let ok = 0;
  for (const bookId of Object.keys(BIBLE_BOOKS)) {
    const file = path.join(SHARD_DIR, `${bookId}.json`);
    if (!fs.existsSync(file)) {
      fail(`缺分片 public/read/companion/${bookId}.json`);
      continue;
    }
    if (fs.readFileSync(file, "utf8") !== `${JSON.stringify(byBook.get(bookId) || {})}\n`) {
      fail(`分片 ${bookId}.json 与索引不一致`);
      continue;
    }
    ok++;
  }
  console.log(`[companion-data] 本地分片 ${ok}/66 卷与索引一致`);
}

async function checkLive(byBook, origin, rev) {
  const base = origin.replace(/\/+$/, "");
  const bookIds = Object.keys(BIBLE_BOOKS);
  let ok = 0;
  const queue = [...bookIds];
  async function worker() {
    while (queue.length) {
      const bookId = queue.shift();
      const url = `${base}/read/companion/${bookId}.json${rev ? `?v=${encodeURIComponent(rev)}` : ""}`;
      try {
        const res = await fetch(url, { headers: { Origin: PACK_ORIGIN, Accept: "application/json" } });
        if (!res.ok) {
          fail(`线上 ${bookId}.json 返回 ${res.status}`);
          continue;
        }
        if (res.headers.get("access-control-allow-origin") !== "*") fail(`线上 ${bookId}.json 缺跨域头，原生壳取不到`);
        const body = await res.json();
        if (JSON.stringify(body) !== JSON.stringify(byBook.get(bookId) || {})) {
          fail(`线上 ${bookId}.json 与本次索引不一致（边缘缓存旧数据或发布漏了分片）`);
          continue;
        }
        const etag = res.headers.get("etag");
        if (etag) {
          const again = await fetch(url, { headers: { Origin: PACK_ORIGIN, "If-None-Match": etag } });
          if (again.headers.get("access-control-allow-origin") !== "*") {
            fail(`线上 ${bookId}.json 回源（${again.status}）缺跨域头，原生壳缓存过期后会取不到`);
          }
        }
        ok++;
      } catch (err) {
        fail(`线上 ${bookId}.json 取不到：${err?.message || err}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`[companion-data] 线上 ${base} 分片 ${ok}/66 卷一致且跨域可取`);
}

const index = loadIndex();
const raw = fs.readFileSync(INDEX_FILE, "utf8");
const byBook = slicesByBook(index.chapters || {});
const live = argValue("--live");
checkIndex(index);
if (!live) {
  checkNativeCopies(raw);
  checkShards(byBook, args.includes("--require-shards"));
} else {
  await checkLive(byBook, live, argValue("--rev") || process.env.ASKBIBLE_BUNDLE_ID || "");
}

if (errors.length) {
  console.error(`[companion-data] ❌ ${errors.length} 处问题：`);
  for (const e of errors.slice(0, 40)) console.error(`  - ${e}`);
  if (errors.length > 40) console.error(`  … 另有 ${errors.length - 40} 处`);
  process.exit(1);
}
console.log("[companion-data] ✅ 通过");
