"use client";

import { LOCAL_SUBSTITUTE_TRANSLATION_IDS } from "@/lib/bible/local-substitute-translation-ids";
import {
  hitsFromRows,
  isBookInScriptureSearchScope,
  isVerseInScriptureSearchScope,
  normalizeScriptureSearchQuery,
  SCRIPTURE_SEARCH_LIMIT,
  SCRIPTURE_SEARCH_MIN_LEN,
  type ScriptureSearchChapterRef,
  type ScriptureSearchHit,
  type ScriptureSearchScope,
} from "@/lib/bible/scripture-search";
import { scriptureBooks } from "@/lib/bible/scripture-books";
import {
  isSafeStaticScriptureIds,
  isSafeStaticScriptureTranslationId,
  staticScriptureBookUrlPath,
  staticScriptureSearchUrlPath,
  type StaticScriptureBookFile,
  type StaticScriptureSearchFile,
} from "@/lib/bible/static-scripture-shape";

/**
 * 全端经文搜索客户端：
 * 1. iOS / Android 原生轻壳内优先直查 `/local-db/search`（本地 C SQLite 离线 0 网络、约 15–60ms）；
 * 2. Web 端拉取单文件紧凑纯文本索引 `/scripture/_search/{translationId}.json`（Brotli ~800KB，1 次请求替代原 11 轮 × 6 卷串行瀑布），
 *    并在进入搜索页时静默预热到内存，后续每次按键纯内存扫描约 2–3ms；
 * 3. 本章范围（`scope === "chapter"`）且整本索引未预热时只取当前单卷 JSON（~50KB）；
 * 4. 若紧凑索引暂不可用，平滑回退按卷并发拉取（Promise 去重 + 22 卷并发）。
 */

const MAX_CACHED_SEARCH_INDEXES = 4;
const FETCH_BATCH_FALLBACK = 22;
const ASCII_ALPHA_RE = /[A-Za-z]/;

type CachedSearchIndex = {
  books: StaticScriptureSearchFile["b"];
  lowerBooks: Record<string, string[][]> | null;
};

const searchIndexCache = new Map<string, CachedSearchIndex>();
const searchIndexInFlight = new Map<string, Promise<CachedSearchIndex | null>>();
const bookCache = new Map<string, StaticScriptureBookFile | null>();
const bookInFlight = new Map<string, Promise<StaticScriptureBookFile | null>>();

function resolveDataTranslationId(translationId: string): string {
  const tid = String(translationId || "").trim();
  return LOCAL_SUBSTITUTE_TRANSLATION_IDS[tid] ?? tid;
}

function isNativePackRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const proto = window.location.protocol;
  const host = window.location.hostname;
  return (
    Boolean((window as unknown as { __ASKBIBLE_NATIVE_SHELL__?: boolean }).__ASKBIBLE_NATIVE_SHELL__) ||
    proto === "askbible-pack:" ||
    host === "appassets.androidplatform.net"
  );
}

export function isScriptureSearchIndexWarm(translationId: string): boolean {
  if (isNativePackRuntime()) return true;
  const dataId = resolveDataTranslationId(translationId);
  return Boolean(dataId && searchIndexCache.has(dataId));
}

export function preloadScriptureSearchWeb(translationId: string): void {
  if (typeof window === "undefined" || isNativePackRuntime()) return;
  const dataId = resolveDataTranslationId(translationId);
  if (!dataId || !isSafeStaticScriptureTranslationId(dataId)) return;
  if (searchIndexCache.has(dataId) || searchIndexInFlight.has(dataId)) return;
  void fetchSearchIndex(dataId);
}

export function __resetScriptureSearchWebCacheForTests(): void {
  searchIndexCache.clear();
  searchIndexInFlight.clear();
  bookCache.clear();
  bookInFlight.clear();
}

function putSearchIndexCache(dataId: string, entry: CachedSearchIndex): CachedSearchIndex {
  if (searchIndexCache.has(dataId)) {
    searchIndexCache.delete(dataId);
  } else if (searchIndexCache.size >= MAX_CACHED_SEARCH_INDEXES) {
    const oldest = searchIndexCache.keys().next().value;
    if (oldest !== undefined) searchIndexCache.delete(oldest);
  }
  searchIndexCache.set(dataId, entry);
  return entry;
}

function fetchSearchIndex(dataId: string): Promise<CachedSearchIndex | null> {
  const cached = searchIndexCache.get(dataId);
  if (cached) return Promise.resolve(cached);
  const existing = searchIndexInFlight.get(dataId);
  if (existing) return existing;

  const job = (async (): Promise<CachedSearchIndex | null> => {
    try {
      const res = await fetch(staticScriptureSearchUrlPath(dataId), { cache: "force-cache" });
      if (!res.ok) return null;
      const parsed = (await res.json()) as Partial<StaticScriptureSearchFile>;
      if (parsed?.v === 1 && parsed.b && typeof parsed.b === "object") {
        return putSearchIndexCache(dataId, {
          books: parsed.b as StaticScriptureSearchFile["b"],
          lowerBooks: null,
        });
      }
    } catch {
      /** 网络波动不写死空值，允许下次重试。 */
    }
    return null;
  })().finally(() => {
    searchIndexInFlight.delete(dataId);
  });

  searchIndexInFlight.set(dataId, job);
  return job;
}

function ensureLowerBooks(index: CachedSearchIndex): Record<string, string[][]> {
  if (index.lowerBooks) return index.lowerBooks;
  const out: Record<string, string[][]> = {};
  for (const [bookId, chapters] of Object.entries(index.books)) {
    out[bookId] = chapters.map((verses) => verses.map((t) => (t ? t.toLowerCase() : "")));
  }
  index.lowerBooks = out;
  return out;
}

function cacheKey(translationId: string, bookId: string): string {
  return `${translationId}/${bookId}`;
}

function fetchBook(
  translationId: string,
  bookId: string,
): Promise<StaticScriptureBookFile | null> {
  const key = cacheKey(translationId, bookId);
  const cached = bookCache.get(key);
  if (cached !== undefined) return Promise.resolve(cached);
  const inFlight = bookInFlight.get(key);
  if (inFlight) return inFlight;

  const job = (async (): Promise<StaticScriptureBookFile | null> => {
    try {
      const res = await fetch(staticScriptureBookUrlPath(translationId, bookId), {
        cache: "force-cache",
      });
      if (res.ok) {
        const parsed = (await res.json()) as Partial<StaticScriptureBookFile>;
        if (parsed?.v === 1 && parsed.c && typeof parsed.c === "object") {
          const value: StaticScriptureBookFile = { v: 1, c: parsed.c as StaticScriptureBookFile["c"] };
          bookCache.set(key, value);
          return value;
        }
      }
    } catch {
      /** 网络/解析失败：不写入缓存，好让下一次搜索有机会重试。 */
    }
    return null;
  })().finally(() => {
    bookInFlight.delete(key);
  });

  bookInFlight.set(key, job);
  return job;
}

/** 按 scope 选出要搜的卷，按圣经卷序（创世记→启示录），与 iOS / 安卓一致（Josh 2026-09-11「搜索结果要按圣经顺序排」）。 */
function booksForScope(
  scope: ScriptureSearchScope,
  chapterRef?: ScriptureSearchChapterRef | null,
): string[] {
  if (scope === "chapter") return chapterRef?.bookId ? [chapterRef.bookId] : [];
  const ordered = [...scriptureBooks].sort((a, b) => a.bookNumber - b.bookNumber).map((b) => b.bookId);
  return scope === "all" ? ordered : ordered.filter((id) => isBookInScriptureSearchScope(id, scope));
}

type Row = { book_id: string; chapter: number; verse: number; text: string };

function collectFromSearchIndex(
  index: CachedSearchIndex,
  books: string[],
  normalizedQuery: string,
  scope: ScriptureSearchScope,
  chapterRef: ScriptureSearchChapterRef | null | undefined,
): { rows: Row[]; total: number } {
  const rows: Row[] = [];
  let total = 0;
  const caseInsensitive = ASCII_ALPHA_RE.test(normalizedQuery);
  const needle = caseInsensitive ? normalizedQuery.toLowerCase() : normalizedQuery;
  const lowerBooks = caseInsensitive ? ensureLowerBooks(index) : null;

  for (const bookId of books) {
    const rawChapters = index.books[bookId];
    if (!rawChapters) continue;
    const matchChapters = lowerBooks ? lowerBooks[bookId] : rawChapters;

    if (scope === "chapter") {
      const ch = chapterRef?.chapter ?? 0;
      if (ch < 1 || ch > rawChapters.length) continue;
      const rawVerses = rawChapters[ch - 1] ?? [];
      const matchVerses = matchChapters?.[ch - 1] ?? rawVerses;
      for (let i = 0; i < rawVerses.length; i += 1) {
        const text = rawVerses[i];
        if (!text || !matchVerses[i]?.includes(needle)) continue;
        total += 1;
        if (rows.length < SCRIPTURE_SEARCH_LIMIT) {
          rows.push({ book_id: bookId, chapter: ch, verse: i + 1, text });
        }
      }
      continue;
    }

    for (let chIdx = 0; chIdx < rawChapters.length; chIdx += 1) {
      const chapter = chIdx + 1;
      const rawVerses = rawChapters[chIdx];
      if (!rawVerses || rawVerses.length === 0) continue;
      const matchVerses = matchChapters?.[chIdx] ?? rawVerses;
      for (let i = 0; i < rawVerses.length; i += 1) {
        const text = rawVerses[i];
        if (!text || !matchVerses[i]?.includes(needle)) continue;
        total += 1;
        if (rows.length < SCRIPTURE_SEARCH_LIMIT) {
          rows.push({ book_id: bookId, chapter, verse: i + 1, text });
        }
      }
    }
  }

  return { rows, total };
}

function collectFromBook(
  bookId: string,
  file: StaticScriptureBookFile,
  normalizedQuery: string,
  scope: ScriptureSearchScope,
  chapterRef: ScriptureSearchChapterRef | null | undefined,
  out: Row[],
): number {
  let matched = 0;
  const caseInsensitive = ASCII_ALPHA_RE.test(normalizedQuery);
  const needle = caseInsensitive ? normalizedQuery.toLowerCase() : normalizedQuery;
  /** 章号按数值升序，对齐服务端的 `ORDER BY chapter, verse`。 */
  const chapters = Object.keys(file.c)
    .map((k) => Number(k))
    .filter((n) => Number.isInteger(n) && n > 0)
    .sort((a, b) => a - b);

  for (const chapter of chapters) {
    if (!isVerseInScriptureSearchScope(bookId, chapter, scope, chapterRef)) continue;
    const entries = file.c[String(chapter)] ?? [];
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      if (entry === undefined || entry === null) continue;
      const text = typeof entry === "string" ? entry : entry.t;
      if (!text) continue;
      const hay = caseInsensitive ? text.toLowerCase() : text;
      if (!hay.includes(needle)) continue;
      matched += 1;
      /** 总数照数，列表只留前 SCRIPTURE_SEARCH_LIMIT 条（D-30） */
      if (out.length < SCRIPTURE_SEARCH_LIMIT) out.push({ book_id: bookId, chapter, verse: i + 1, text });
    }
  }
  return matched;
}

type ScriptureSearchWebResult = { hits: ScriptureSearchHit[]; total: number };

async function searchViaNativeLocalDb(
  dataId: string,
  query: string,
  scope: ScriptureSearchScope,
  chapterRef?: ScriptureSearchChapterRef | null,
): Promise<ScriptureSearchWebResult | null> {
  if (!isNativePackRuntime()) return null;
  try {
    const qs = new URLSearchParams({
      t: dataId,
      q: query,
      limit: String(SCRIPTURE_SEARCH_LIMIT),
      scope,
    });
    if (scope === "chapter" && chapterRef?.bookId && Number.isInteger(chapterRef.chapter)) {
      qs.set("b", chapterRef.bookId.toUpperCase());
      qs.set("c", String(chapterRef.chapter));
    }
    const res = await fetch(`/local-db/search?${qs.toString()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const raw = (await res.json()) as {
      translationId?: string;
      total?: number;
      hits?: Array<{
        bookId?: string;
        book_id?: string;
        chapter?: number;
        verse?: number;
        text?: string;
      }>;
    };
    if (!Array.isArray(raw?.hits)) return null;
    /**
     * iOS LocalDBRouter 在请求未内置译本（如 kjv / asv 未下载 sqlite）时会回退到 web-en / cuv-simp 并填在 translationId；
     * 若当前联网且有对应静态译本，让其继续走静态索引以搜准所选译本，离线时再兜底采用本地回退结果。
     */
    const online = typeof navigator === "undefined" || navigator.onLine !== false;
    if (
      raw.translationId &&
      raw.translationId !== dataId &&
      online &&
      isSafeStaticScriptureTranslationId(dataId)
    ) {
      return null;
    }
    const rows: Row[] = raw.hits
      .map((h) => ({
        book_id: String(h.bookId ?? h.book_id ?? "").toUpperCase(),
        chapter: Number(h.chapter ?? 0),
        verse: Number(h.verse ?? 0),
        text: String(h.text ?? ""),
      }))
      .filter((r) => r.book_id.length > 0 && r.chapter >= 1 && r.verse >= 1 && r.text.length > 0);
    const hits = hitsFromRows(rows).slice(0, SCRIPTURE_SEARCH_LIMIT);
    const total = Math.max(hits.length, Number(raw.total ?? hits.length) || 0);
    return { hits, total };
  } catch {
    return null;
  }
}

/** 返回最多 SCRIPTURE_SEARCH_LIMIT 条命中 + 实际总数（D-30：要报总数，所以范围内的卷都要搜完） */
export async function searchScriptureVersesWeb(
  translationId: string,
  query: string,
  scope: ScriptureSearchScope,
  chapterRef?: ScriptureSearchChapterRef | null,
): Promise<ScriptureSearchWebResult> {
  const empty = { hits: [], total: 0 };
  const dataId = resolveDataTranslationId(translationId);
  if (!dataId) return empty;

  const q = normalizeScriptureSearchQuery(query);
  if (!q || q.length < SCRIPTURE_SEARCH_MIN_LEN) return empty;
  if (scope === "chapter" && (!chapterRef?.bookId || !Number.isInteger(chapterRef.chapter))) {
    return empty;
  }

  // 1. 原生壳优先直查本机 C SQLite（0ms 级离线响应）
  const nativeHit = await searchViaNativeLocalDb(dataId, q, scope, chapterRef);
  if (nativeHit) return nativeHit;

  const books = booksForScope(scope, chapterRef).filter((bookId) =>
    isSafeStaticScriptureIds(dataId, bookId),
  );
  if (books.length === 0) return empty;

  // 2. 本章范围且整本索引尚未入内存：只取当前单卷（~50KB），免等整本索引
  if (scope === "chapter" && !searchIndexCache.has(dataId)) {
    const singleBook = books[0];
    const file = await fetchBook(dataId, singleBook);
    if (file) {
      const rows: Row[] = [];
      const total = collectFromBook(singleBook, file, q, scope, chapterRef, rows);
      return { hits: hitsFromRows(rows).slice(0, SCRIPTURE_SEARCH_LIMIT), total };
    }
  }

  // 3. Web 主路径：单文件紧凑纯文本索引（1 次请求 + 内存复用）
  if (isSafeStaticScriptureTranslationId(dataId)) {
    const index = await fetchSearchIndex(dataId);
    if (index) {
      const { rows, total } = collectFromSearchIndex(index, books, q, scope, chapterRef);
      return { hits: hitsFromRows(rows).slice(0, SCRIPTURE_SEARCH_LIMIT), total };
    }
  }

  // 4. 兜底路径：按卷静态分片并发拉取
  const rows: Row[] = [];
  let total = 0;
  for (let i = 0; i < books.length; i += FETCH_BATCH_FALLBACK) {
    const batch = books.slice(i, i + FETCH_BATCH_FALLBACK);
    const files = await Promise.all(batch.map((bookId) => fetchBook(dataId, bookId)));
    for (let j = 0; j < batch.length; j += 1) {
      const file = files[j];
      if (!file) continue;
      total += collectFromBook(batch[j], file, q, scope, chapterRef, rows);
    }
  }

  return { hits: hitsFromRows(rows).slice(0, SCRIPTURE_SEARCH_LIMIT), total };
}
