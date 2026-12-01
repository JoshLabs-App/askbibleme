import {
  LOCAL_DB_ROUTES,
  type BibleChapterPayload,
  type BibleSearchHit,
  type BibleTranslationInfo,
  type BibleVerse,
  type ChapterVerseXrefs,
  type CompanionChapterEntry,
  type PostReadingEditionData,
  type VerseTimingCue,
  type XrefTarget,
} from "./contracts";
import {
  opfsDownloadTranslation,
  opfsGetChapter,
  opfsGetInfoEdition,
  opfsSearch,
} from "./opfs-sqlite-client";

const DB_NAME = "askbible-kernel-db";
const DB_VERSION = 1;
const STORE_CHAPTERS = "chapters";
const STORE_META = "meta";

const STATIC_CANDIDATES = [
  "",
  "https://media.askbible.me",
  "https://pub-f30fb48025d841f09c37bb9b52df5354.r2.dev",
];

export const DEFAULT_TRANSLATIONS: BibleTranslationInfo[] = [
  { id: "cuv-simp", name: "和合本 (简体)", shortName: "和合本", language: "zh-Hans", bundled: true },
  { id: "cuv-trad", name: "和合本 (繁體)", shortName: "和合本繁", language: "zh-Hant", bundled: true },
  { id: "web-en", name: "World English Bible", shortName: "WEB", language: "en", bundled: true },
  { id: "ust-en", name: "UnfoldingWord Simplified", shortName: "UST", language: "en" },
  { id: "kjv", name: "King James Version", shortName: "KJV", language: "en" },
];

type RawStaticVerse = string | { t: string; r?: number };
interface RawStaticBook {
  v?: number;
  c?: Record<string, RawStaticVerse[]>;
}

const BUNDLED_FALLBACK_CHAPTERS: Record<string, BibleVerse[]> = {
  "cuv-simp:GEN:1": [
    { verse: 1, text: "起初，神创造天地。" },
    { verse: 2, text: "地是空虚混沌，渊面黑暗；神的灵运行在水面上。" },
    { verse: 3, text: "神说：「要有光」，就有了光。" },
    { verse: 4, text: "神看光是好的，就把光暗分开了。" },
    { verse: 5, text: "神称光为「昼」，称暗为「夜」。有晚上，有早晨，这是头一日。" },
  ],
  "cuv-simp:PSA:23": [
    { verse: 1, text: "耶和华是我的牧者，我必不致缺乏。" },
    { verse: 2, text: "他使我躺卧在青草地上，领我在可安歇的水边。" },
    { verse: 3, text: "他使我的灵魂苏醒，为自己的名引导我走义路。" },
    { verse: 4, text: "我虽然行过死荫的幽谷，也不怕遭害，因为你与我同在；你的杖，你的竿，都安慰我。" },
    { verse: 5, text: "在我敌人面前，你为我摆设筵席；你用油膏了我的头，使我的福杯满溢。" },
    { verse: 6, text: "我一生一世必有恩惠慈爱随着我；我且要住在耶和华的殿中，直到永远。" },
  ],
  "cuv-simp:JHN:1": [
    { verse: 1, text: "太初有道，道与神同在，道就是神。", refCount: 14 },
    { verse: 2, text: "这道太初与神同在。", refCount: 4 },
    { verse: 3, text: "万物是借着他造的；凡被造的，没有一样不是借着他造的。", refCount: 10 },
    { verse: 4, text: "生命在他里头，这生命就是人的光。", refCount: 2 },
    { verse: 5, text: "光照在黑暗里，黑暗却不接受光。", refCount: 9 },
  ],
  "web-en:JHN:1": [
    { verse: 1, text: "In the beginning was the Word, and the Word was with God, and the Word was God." },
    { verse: 2, text: "The same was in the beginning with God." },
    { verse: 3, text: "All things were made through him. Without him, nothing was made that has been made." },
    { verse: 4, text: "In him was life, and the life was the light of men." },
    { verse: 5, text: "The light shines in the darkness, and the darkness hasn't overcome it." },
  ],
};

// 同步内存级 LRU 缓存：实现邻章预热后 0ms 零白闪同步翻章
const chapterRamCache = new Map<string, BibleChapterPayload>();
const xrefBookCache = new Map<string, Record<string, ChapterVerseXrefs[]>>();
const companionBookCache = new Map<string, Record<string, CompanionChapterEntry>>();
const infoEditionBookCache = new Map<string, Record<string, PostReadingEditionData>>();
let bundledCompanionAll: Record<string, CompanionChapterEntry> | null = null;

function putRamChapter(payload: BibleChapterPayload): BibleChapterPayload {
  const key = `${payload.translationId}:${payload.bookId.toUpperCase()}:${payload.chapter}`;
  if (chapterRamCache.size > 160) {
    const oldest = chapterRamCache.keys().next().value;
    if (oldest) chapterRamCache.delete(oldest);
  }
  chapterRamCache.set(key, payload);
  return payload;
}

function openKernelDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHAPTERS)) {
          db.createObjectStore(STORE_CHAPTERS, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openKernelDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName: string, value: unknown): Promise<void> {
  const db = await openKernelDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbAllChapters(): Promise<
  Array<{ key: string; translationId: string; bookId: string; chapter: number; verses: BibleVerse[] }>
> {
  const db = await openKernelDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CHAPTERS, "readonly");
      const req = tx.objectStore(STORE_CHAPTERS).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function normalizeVerses(rawList: Array<RawStaticVerse | null | undefined>): BibleVerse[] {
  const out: BibleVerse[] = [];
  rawList.forEach((item, idx) => {
    if (item == null) return;
    if (typeof item === "string") {
      if (item.trim()) out.push({ verse: idx + 1, text: item });
      return;
    }
    if (typeof item === "object" && typeof item.t === "string" && item.t.trim()) {
      out.push({
        verse: idx + 1,
        text: item.t,
        refCount: item.r,
      });
    }
  });
  return out;
}

async function fetchJsonWithFallback<T>(relPath: string): Promise<T | null> {
  for (const base of STATIC_CANDIDATES) {
    try {
      const res = await fetch(`${base}${relPath}`);
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function createBibleRepo(isNative: () => boolean) {
  function peekChapterSync(
    translationId: string,
    bookId: string,
    chapter: number,
  ): BibleChapterPayload | null {
    return chapterRamCache.get(`${translationId}:${bookId.toUpperCase()}:${chapter}`) ?? null;
  }

  async function getTranslations(): Promise<BibleTranslationInfo[]> {
    if (isNative()) {
      try {
        const res = await fetch(LOCAL_DB_ROUTES.translations, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as BibleTranslationInfo[] | { translations: BibleTranslationInfo[] };
          return Array.isArray(data) ? data : data.translations;
        }
      } catch {
        // Fallback below
      }
    }

    const downloaded = await idbGet<{ key: string; ids: string[] }>(STORE_META, "downloaded-translations");
    const downloadedSet = new Set(downloaded?.ids ?? []);
    return DEFAULT_TRANSLATIONS.map((t) => ({
      ...t,
      downloaded: t.bundled || downloadedSet.has(t.id),
    }));
  }

  async function getChapter(
    translationId: string,
    bookId: string,
    chapter: number,
  ): Promise<BibleChapterPayload> {
    const upperBook = bookId.toUpperCase();
    const ramHit = peekChapterSync(translationId, upperBook, chapter);
    if (ramHit) return ramHit;

    if (isNative()) {
      try {
        const url = `${LOCAL_DB_ROUTES.chapter}?t=${encodeURIComponent(translationId)}&b=${encodeURIComponent(upperBook)}&c=${chapter}`;
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { verses?: BibleVerse[] };
          if (data.verses?.length) {
            return putRamChapter({
              translationId,
              bookId: upperBook,
              chapter,
              verses: data.verses,
              source: "sqlite",
            });
          }
        }
      } catch {
        // Fallback below
      }
    } else {
      // 浏览器优先尝试已就绪的 OPFS SQLite Worker（0 主线程阻塞、全离线）
      const opfsVerses = await opfsGetChapter(translationId, upperBook, chapter, false);
      if (opfsVerses?.length) {
        return putRamChapter({
          translationId,
          bookId: upperBook,
          chapter,
          verses: opfsVerses,
          source: "opfs-sqlite",
        });
      }
    }

    const cacheKey = `${translationId}:${upperBook}:${chapter}`;
    const cached = await idbGet<{ key: string; verses: BibleVerse[] }>(STORE_CHAPTERS, cacheKey);
    if (cached?.verses?.length) {
      return putRamChapter({
        translationId,
        bookId: upperBook,
        chapter,
        verses: cached.verses,
        source: "indexeddb",
      });
    }

    const rawBook = await fetchJsonWithFallback<RawStaticBook>(
      `/scripture/${encodeURIComponent(translationId)}/${encodeURIComponent(upperBook)}.json`,
    );
    const rawChapter = rawBook?.c?.[String(chapter)];
    if (rawBook?.c && Array.isArray(rawChapter)) {
      const entries = Object.entries(rawBook.c);
      void Promise.all(
        entries.map(([chStr, list]) => {
          const normalized = normalizeVerses(list);
          putRamChapter({
            translationId,
            bookId: upperBook,
            chapter: Number(chStr),
            verses: normalized,
            source: "memory",
          });
          return idbPut(STORE_CHAPTERS, {
            key: `${translationId}:${upperBook}:${chStr}`,
            translationId,
            bookId: upperBook,
            chapter: Number(chStr),
            verses: normalized,
          });
        }),
      );
      return putRamChapter({
        translationId,
        bookId: upperBook,
        chapter,
        verses: normalizeVerses(rawChapter),
        source: "network",
      });
    }

    if (!isNative()) {
      const downloadedOpfs = await opfsGetChapter(translationId, upperBook, chapter, true);
      if (downloadedOpfs?.length) {
        return putRamChapter({
          translationId,
          bookId: upperBook,
          chapter,
          verses: downloadedOpfs,
          source: "opfs-sqlite",
        });
      }
    }

    const bundled = BUNDLED_FALLBACK_CHAPTERS[cacheKey] ?? BUNDLED_FALLBACK_CHAPTERS["cuv-simp:JHN:1"];
    return putRamChapter({
      translationId,
      bookId: upperBook,
      chapter,
      verses: bundled,
      source: "bundled",
    });
  }

  function prefetchChapter(translationId: string, bookId: string, chapter: number): void {
    const upper = bookId.toUpperCase();
    if (peekChapterSync(translationId, upper, chapter)) return;
    void getChapter(translationId, upper, chapter);
  }

  async function search(
    translationId: string,
    keyword: string,
    limit = 50,
  ): Promise<BibleSearchHit[]> {
    const q = keyword.trim();
    if (!q) return [];

    if (isNative()) {
      try {
        const url = `${LOCAL_DB_ROUTES.search}?t=${encodeURIComponent(translationId)}&q=${encodeURIComponent(q)}&limit=${limit}`;
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as BibleSearchHit[] | { hits: BibleSearchHit[] };
          return Array.isArray(data) ? data : (data.hits ?? []);
        }
      } catch {
        // Fallback below
      }
    } else {
      const opfsHits = await opfsSearch(translationId, q, limit);
      if (opfsHits && opfsHits.length > 0) {
        return opfsHits;
      }
    }

    const lower = q.toLowerCase();
    const hits: BibleSearchHit[] = [];
    const seen = new Set<string>();
    const allCached = await idbAllChapters();

    for (const ch of allCached) {
      if (ch.translationId !== translationId) continue;
      for (const v of ch.verses) {
        if (v.text.toLowerCase().includes(lower)) {
          const k = `${ch.bookId}:${ch.chapter}:${v.verse}`;
          if (!seen.has(k)) {
            seen.add(k);
            hits.push({
              translationId,
              bookId: ch.bookId,
              chapter: ch.chapter,
              verse: v.verse,
              text: v.text,
            });
            if (hits.length >= limit) return hits;
          }
        }
      }
    }
    return hits;
  }

  async function getXrefs(bookId: string, chapter: number): Promise<ChapterVerseXrefs[]> {
    const upper = bookId.toUpperCase();
    if (isNative()) {
      try {
        const res = await fetch(
          `${LOCAL_DB_ROUTES.xrefs}?b=${encodeURIComponent(upper)}&c=${chapter}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as { xrefs?: ChapterVerseXrefs[] };
          if (Array.isArray(data.xrefs)) return data.xrefs;
        }
      } catch {
        // Fallback below
      }
    }

    let bookMap = xrefBookCache.get(upper);
    if (!bookMap) {
      const raw = await fetchJsonWithFallback<{
        c?: Record<string, Array<{ verse: number; outgoing?: XrefTarget[] }>>;
      }>(`/xrefs/${encodeURIComponent(upper)}.json`);
      bookMap = {};
      if (raw?.c) {
        for (const [chKey, arr] of Object.entries(raw.c)) {
          bookMap[chKey] = (arr ?? []).map((item) => ({
            verse: item.verse,
            outgoing: item.outgoing ?? [],
          }));
        }
      }
      xrefBookCache.set(upper, bookMap);
    }
    return bookMap[String(chapter)] ?? [];
  }

  async function getVerseTimings(bookId: string, chapter: number): Promise<VerseTimingCue[]> {
    const upper = bookId.toUpperCase();
    if (isNative()) {
      try {
        const res = await fetch(
          `${LOCAL_DB_ROUTES.verseTimings}?b=${encodeURIComponent(upper)}&c=${chapter}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as VerseTimingCue[] | { cues?: VerseTimingCue[] };
          const list = Array.isArray(data) ? data : (data.cues ?? []);
          if (list.length > 0) return list;
        }
      } catch {
        // Fallback below
      }
    }
    const cues = await fetchJsonWithFallback<VerseTimingCue[]>(
      `/verse-timings/${encodeURIComponent(upper)}-${chapter}.json`,
    );
    return Array.isArray(cues) ? cues : [];
  }

  async function getPostReadingEditions(
    bookId: string,
    chapter: number,
  ): Promise<PostReadingEditionData> {
    const upper = bookId.toUpperCase();
    if (isNative()) {
      try {
        const res = await fetch(
          `${LOCAL_DB_ROUTES.infoEdition}?b=${encodeURIComponent(upper)}&c=${chapter}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as PostReadingEditionData;
          if (data.exploreMarkdown || data.infoMarkdown || data.infoEnMarkdown) {
            return data;
          }
        }
      } catch {
        // Fallback below
      }
    } else {
      const opfsEd = await opfsGetInfoEdition(upper, chapter, false);
      if (opfsEd && (opfsEd.exploreMarkdown || opfsEd.infoMarkdown || opfsEd.infoEnMarkdown)) {
        return opfsEd;
      }
    }

    let bookEditions = infoEditionBookCache.get(upper);
    if (!bookEditions) {
      const shard = await fetchJsonWithFallback<Record<string, PostReadingEditionData>>(
        `/read/info-edition/${encodeURIComponent(upper)}.json`,
      );
      if (shard) {
        bookEditions = shard;
        infoEditionBookCache.set(upper, shard);
      }
    }
    if (bookEditions?.[String(chapter)]) {
      return bookEditions[String(chapter)];
    }

    if (!isNative()) {
      const opfsRemote = await opfsGetInfoEdition(upper, chapter, true);
      if (opfsRemote) return opfsRemote;
    }
    return {};
  }

  async function getCompanionChapter(
    bookId: string,
    chapter: number,
  ): Promise<CompanionChapterEntry | null> {
    const upper = bookId.toUpperCase();
    if (isNative()) {
      try {
        const res = await fetch(
          `${LOCAL_DB_ROUTES.infoEdition}?b=${encodeURIComponent(upper)}&c=${chapter}`,
          { cache: "no-store" },
        );
        if (res.ok) {
          const data = (await res.json()) as { companion?: CompanionChapterEntry | null };
          if (data.companion) return data.companion;
        }
      } catch {
        // Fallback below
      }
      if (!bundledCompanionAll) {
        try {
          const localRes = await fetch("/data/companion-index.json");
          if (localRes.ok) {
            const parsed = (await localRes.json()) as {
              chapters?: Record<string, CompanionChapterEntry>;
            };
            bundledCompanionAll = parsed?.chapters ?? {};
          } else {
            bundledCompanionAll = {};
          }
        } catch {
          bundledCompanionAll = {};
        }
      }
      if (bundledCompanionAll[`${upper}.${chapter}`]) {
        return bundledCompanionAll[`${upper}.${chapter}`];
      }
    }

    let bookMap = companionBookCache.get(upper);
    if (!bookMap) {
      const raw = await fetchJsonWithFallback<Record<string, unknown>>(
        `/read/companion/${encodeURIComponent(upper)}.json`,
      );
      if (raw && typeof raw === "object") {
        bookMap = (raw.chapters as Record<string, CompanionChapterEntry>) ??
          (raw as Record<string, CompanionChapterEntry>);
      } else {
        bookMap = {};
      }
      companionBookCache.set(upper, bookMap);
    }
    return bookMap[String(chapter)] ?? bookMap[`${upper}.${chapter}`] ?? null;
  }

  async function markTranslationDownloaded(translationId: string): Promise<string[]> {
    if (!isNative()) {
      await opfsDownloadTranslation(translationId);
    }
    const existing = await idbGet<{ key: string; ids: string[] }>(STORE_META, "downloaded-translations");
    const nextIds = Array.from(new Set([...(existing?.ids ?? []), translationId]));
    await idbPut(STORE_META, { key: "downloaded-translations", ids: nextIds });
    return nextIds;
  }

  async function getDownloadedTranslationIds(): Promise<string[]> {
    const existing = await idbGet<{ key: string; ids: string[] }>(STORE_META, "downloaded-translations");
    const base = DEFAULT_TRANSLATIONS.filter((t) => t.bundled).map((t) => t.id);
    return Array.from(new Set([...base, ...(existing?.ids ?? [])]));
  }

  return {
    peekChapterSync,
    prefetchChapter,
    getTranslations,
    getChapter,
    search,
    getXrefs,
    getVerseTimings,
    getPostReadingEditions,
    getCompanionChapter,
    markTranslationDownloaded,
    getDownloadedTranslationIds,
  };
}
