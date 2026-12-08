import { joinVerseRangeText, scriptureXrefSnippetKey } from "@/lib/bible/join-verse-range-text";
import type { LoadedChapter } from "@/lib/bible/load-chapter-from-default-translation";
import { LOCAL_SUBSTITUTE_TRANSLATION_IDS } from "@/lib/bible/local-substitute-translation-ids";
import { normalizeVerseTextForHomeDisplay } from "@/lib/bible/normalize-verse-text-for-home-display";
import { scriptureBooks } from "@/lib/bible/scripture-books";
import type { ScriptureVerseXrefs, ScriptureXrefTarget } from "@/lib/bible/scripture-xref-types";
import { stripZhVerseDisplayNotes } from "@/lib/bible/strip-zh-verse-display-notes";
import {
  isSafeStaticScriptureIds,
  staticScriptureBookUrlPath,
  type StaticScriptureBookFile,
} from "@/lib/bible/static-scripture-shape";
import { staticScriptureEntriesToLoadedVerses } from "@/lib/bible/static-scripture-verses";
import {
  isSafeStaticXrefBookId,
  staticXrefsBookUrlPath,
  type StaticXrefsBookFile,
} from "@/lib/bible/static-xrefs-shape";
import type { BibleTranslationsIndex } from "@/lib/bible/translations-types";
import type { AppLocale } from "@/lib/i18n/config";
import {
  pickFallbackTranslationId,
  type ReadChapterFallbackInfo,
} from "@/lib/read/read-chapter-format";

/**
 * 网页读经章页的浏览器端取数。
 *
 * 章页不再在服务端读 cookie / 文件——页面本身是静态壳，经文由浏览器取按卷静态 JSON
 * （/scripture/{译本}/{卷}.json，CDN 全缓存），交叉引用同理（/xrefs/{卷}.json）。
 * 远程译本（ESV / YouVersion / api-bible 等需要服务端 API key）静态产物里没有，
 * 回落到 /api/read/chapter。
 */

type TranslationMeta = BibleTranslationsIndex["translations"][number];

const MAX_CACHED_BOOKS = 8;
const bookCache = new Map<string, Promise<StaticScriptureBookFile | null>>();
const resolvedBookCache = new Map<string, StaticScriptureBookFile>();
const xrefCache = new Map<string, Promise<StaticXrefsBookFile | null>>();

function remember<T>(cache: Map<string, Promise<T | null>>, key: string, make: () => Promise<T | null>) {
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size >= MAX_CACHED_BOOKS) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  const p = make().then((v) => {
    /** 只记成功结果：失败多半是网络抖动，下次应该重试。 */
    if (v === null) cache.delete(key);
    return v;
  });
  cache.set(key, p);
  return p;
}

function rememberResolvedBook(key: string, file: StaticScriptureBookFile) {
  if (resolvedBookCache.has(key)) resolvedBookCache.delete(key);
  while (resolvedBookCache.size >= MAX_CACHED_BOOKS) {
    const oldest = resolvedBookCache.keys().next().value;
    if (oldest === undefined) break;
    resolvedBookCache.delete(oldest);
  }
  resolvedBookCache.set(key, file);
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    // 内核入口冷开时可能已提前发出同一请求（kernel/src/main.tsx，D-304），用一次即清
    const early = typeof window !== "undefined"
      ? (window as unknown as { __abEarlyFetch?: Record<string, Promise<Response>> }).__abEarlyFetch
      : undefined;
    const pending = early?.[url];
    if (pending) delete early![url];
    const res = (await pending?.catch(() => null)) ?? (await fetch(url, { cache: "force-cache" }));
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function fetchBookFile(translationId: string, bookId: string): Promise<StaticScriptureBookFile | null> {
  const cacheKey = `${translationId}/${bookId}`;
  return remember(bookCache, cacheKey, async () => {
    const raw = (await fetchJson(staticScriptureBookUrlPath(translationId, bookId))) as
      | Partial<StaticScriptureBookFile>
      | null;
    /** 版本不认识就当没有，交给 API 回落，好过按旧形状静默错读。 */
    if (raw?.v !== 1 || !raw.c || typeof raw.c !== "object") return null;
    const parsed: StaticScriptureBookFile = { v: 1, c: raw.c as StaticScriptureBookFile["c"] };
    rememberResolvedBook(cacheKey, parsed);
    return parsed;
  });
}

async function loadViaStatic(
  meta: TranslationMeta,
  bookId: string,
  chapter: number,
  bookName: string,
): Promise<LoadedChapter | null> {
  const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[meta.id] ?? meta.id;
  if (!isSafeStaticScriptureIds(dataId, bookId)) return null;
  const file = await fetchBookFile(dataId, bookId);
  const entries = file?.c[String(chapter)];
  if (!entries || entries.length === 0) return null;
  const verses = staticScriptureEntriesToLoadedVerses(entries);
  if (verses.length === 0) return null;
  return {
    translationId: meta.id,
    labelZh: meta.labelZh,
    labelEn: meta.labelEn,
    bookId,
    bookName,
    chapter,
    verses,
  };
}

async function loadViaApi(translationId: string, bookId: string, chapter: number): Promise<LoadedChapter | null> {
  try {
    const qs = new URLSearchParams({ bookId, chapter: String(chapter), translationId });
    const res = await fetch(`/api/read/chapter?${qs.toString()}`);
    if (!res.ok) return null;
    const body = (await res.json()) as { ok?: boolean; data?: LoadedChapter };
    return body.ok && body.data?.verses?.length ? body.data : null;
  } catch {
    return null;
  }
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

async function loadViaNativeLocalDb(
  meta: TranslationMeta,
  bookId: string,
  chapter: number,
  bookName: string,
): Promise<LoadedChapter | null> {
  if (!isNativePackRuntime()) return null;
  const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[meta.id] ?? meta.id;
  try {
    /** 参数名必须是 t / b / c：安卓 NativeMediaBridge.handleLocalDbChapter 与 iOS LocalDBRouter 只认这三个。 */
    const qs = new URLSearchParams({
      t: dataId,
      b: bookId.toUpperCase(),
      c: String(chapter),
    });
    const res = await fetch(`/local-db/chapter?${qs.toString()}`);
    if (!res.ok) return null;
    const raw = (await res.json()) as {
      verses?: Array<{
        v?: number;
        verse?: number;
        number?: number;
        t?: string;
        text?: string;
        themeRepeatCount?: number;
      }>;
    };
    if (!Array.isArray(raw?.verses) || raw.verses.length === 0) return null;
    /** 按节号放到下标 v-1（staticScriptureEntriesToLoadedVerses 用下标推节号），条目形状同静态 JSON 的 {t, r}。 */
    const entries: (StaticScriptureBookFile["c"][string][number] | undefined)[] = [];
    for (const row of raw.verses) {
      const v = Number(row.v ?? row.verse ?? row.number ?? 0);
      const t = String(row.t ?? row.text ?? "").trim();
      if (!(v > 0) || t.length === 0) continue;
      entries[v - 1] = { t, r: Number(row.themeRepeatCount ?? 0) || 0 };
    }
    const verses = staticScriptureEntriesToLoadedVerses(entries);
    if (verses.length === 0) return null;
    return {
      translationId: meta.id,
      labelZh: meta.labelZh,
      labelEn: meta.labelEn,
      bookId,
      bookName,
      chapter,
      verses,
    };
  } catch {
    return null;
  }
}

function scheduleIdleNeighborPrefetch(translationId: string, bookId: string, chapter: number) {
  if (typeof window === "undefined" || isNativePackRuntime()) return;
  const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[translationId] ?? translationId;
  const run = () => {
    const idx = scriptureBooks.findIndex((b) => b.bookId === bookId);
    if (idx < 0) return;
    const cur = scriptureBooks[idx];
    if (isSafeStaticScriptureIds(dataId, bookId)) {
      void fetchBookFile(dataId, bookId);
    }
    if (chapter <= 1 && idx > 0) {
      const prevBook = scriptureBooks[idx - 1].bookId;
      if (isSafeStaticScriptureIds(dataId, prevBook)) void fetchBookFile(dataId, prevBook);
    }
    if (chapter >= cur.chapters && idx + 1 < scriptureBooks.length) {
      const nextBook = scriptureBooks[idx + 1].bookId;
      if (isSafeStaticScriptureIds(dataId, nextBook)) void fetchBookFile(dataId, nextBook);
    }
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (typeof ric === "function") {
    ric(run, { timeout: 1200 });
  } else {
    setTimeout(run, 180);
  }
}

/** 仅从静态按卷 JSON 读取单章经文（不走 /api/read/chapter），供电视页与金句池复用。 */
export async function loadStaticChapterVersesClient(
  translationId: string,
  bookId: string,
  chapter: number,
): Promise<{ verse: number; text: string }[] | null> {
  const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[translationId] ?? translationId;
  const upperBook = bookId.toUpperCase();
  if (!isSafeStaticScriptureIds(dataId, upperBook)) return null;
  const file = await fetchBookFile(dataId, upperBook);
  const entries = file?.c[String(chapter)];
  if (!entries || entries.length === 0) return null;
  const verses = staticScriptureEntriesToLoadedVerses(entries);
  return verses.length > 0 ? verses : null;
}

/** 读一章：原生壳优先走 0ms /local-db/chapter SQLite，网页走按卷静态 JSON + 邻章预取，远程译本回落 /api/read/chapter。 */
export async function loadReadChapterTranslationClient(
  index: BibleTranslationsIndex,
  translationId: string,
  bookId: string,
  chapter: number,
): Promise<LoadedChapter | null> {
  const meta = index.translations.find((t) => t.id === translationId);
  if (!meta || meta.enabled === false) return null;
  const bookMeta = scriptureBooks.find((b) => b.bookId === bookId);
  if (!bookMeta) return null;
  const fromNative = await loadViaNativeLocalDb(meta, bookId, chapter, bookMeta.bookName);
  if (fromNative) return fromNative;
  const fromStatic = await loadViaStatic(meta, bookId, chapter, bookMeta.bookName);
  if (fromStatic) {
    scheduleIdleNeighborPrefetch(translationId, bookId, chapter);
    return fromStatic;
  }
  return loadViaApi(translationId, bookId, chapter);
}

export type ReadChapterClientData = {
  primary: LoadedChapter;
  fallbackFrom: ReadChapterFallbackInfo | null;
  contrasts: { translationId: string; chapter: LoadedChapter }[];
};

/** 同步读取已缓存的静态书卷（同卷翻章时 0ms 出数、避免组件树卸载重建）。 */
export function peekReadChapterClientSync(args: {
  index: BibleTranslationsIndex;
  primaryTranslationId: string;
  contrastTranslationIds: string[];
  bookId: string;
  chapter: number;
}): ReadChapterClientData | null {
  if (isNativePackRuntime()) return null;
  const { index, primaryTranslationId, contrastTranslationIds, bookId, chapter } = args;
  const bookMeta = scriptureBooks.find((b) => b.bookId === bookId);
  if (!bookMeta) return null;

  const readSync = (tid: string): LoadedChapter | null => {
    const meta = index.translations.find((t) => t.id === tid);
    if (!meta || meta.enabled === false) return null;
    const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[meta.id] ?? meta.id;
    if (!isSafeStaticScriptureIds(dataId, bookId)) return null;
    const file = resolvedBookCache.get(`${dataId}/${bookId}`);
    const entries = file?.c[String(chapter)];
    if (!entries || entries.length === 0) return null;
    const verses = staticScriptureEntriesToLoadedVerses(entries);
    if (verses.length === 0) return null;
    return {
      translationId: meta.id,
      labelZh: meta.labelZh,
      labelEn: meta.labelEn,
      bookId,
      bookName: bookMeta.bookName,
      chapter,
      verses,
    };
  };

  const primary = readSync(primaryTranslationId);
  if (!primary) return null;
  const contrasts: { translationId: string; chapter: LoadedChapter }[] = [];
  for (const cid of contrastTranslationIds) {
    const c = readSync(cid);
    if (!c) return null;
    contrasts.push({ translationId: cid, chapter: c });
  }
  return { primary, fallbackFrom: null, contrasts };
}

/** 主译本 + 缺本章回退 + 对照译本。取不到任何一份主经文时返回 null。 */
export async function loadReadChapterClient(args: {
  index: BibleTranslationsIndex;
  primaryTranslationId: string;
  contrastTranslationIds: string[];
  bookId: string;
  chapter: number;
  locale: AppLocale;
}): Promise<ReadChapterClientData | null> {
  const { index, primaryTranslationId, contrastTranslationIds, bookId, chapter, locale } = args;

  let primary = await loadReadChapterTranslationClient(index, primaryTranslationId, bookId, chapter);
  let fallbackFrom: ReadChapterFallbackInfo | null = null;
  if (!primary) {
    const fallbackId = pickFallbackTranslationId(index, primaryTranslationId, locale);
    const fallbackChapter = fallbackId
      ? await loadReadChapterTranslationClient(index, fallbackId, bookId, chapter)
      : null;
    if (fallbackChapter) {
      const fromMeta = index.translations.find((t) => t.id === primaryTranslationId);
      primary = fallbackChapter;
      fallbackFrom = {
        fromTranslationId: primaryTranslationId,
        fromLabelZh: fromMeta?.labelZh || primaryTranslationId,
        fromLabelEn: fromMeta?.labelEn || primaryTranslationId,
      };
    }
  }
  if (!primary) return null;

  const loaded = await Promise.all(
    contrastTranslationIds.map(async (id) => {
      const c = await loadReadChapterTranslationClient(index, id, bookId, chapter);
      return c ? { translationId: id, chapter: c } : null;
    }),
  );
  return {
    primary,
    fallbackFrom,
    contrasts: loaded.filter((c): c is { translationId: string; chapter: LoadedChapter } => c !== null),
  };
}

/** 本章交叉引用：原生壳优先走 0ms /local-db/xrefs SQLite，网页取静态按卷 JSON。 */
export async function loadReadChapterXrefsClient(
  bookId: string,
  chapter: number,
): Promise<ScriptureVerseXrefs[] | null> {
  if (!isSafeStaticXrefBookId(bookId)) return null;
  if (isNativePackRuntime()) {
    try {
      const qs = new URLSearchParams({ b: bookId.toUpperCase(), c: String(chapter) });
      const res = await fetch(`/local-db/xrefs?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          xrefs?: Record<string, ScriptureXrefTarget[]> | Array<{ verse: number; outgoing?: ScriptureXrefTarget[] }>;
        };
        // iOS LocalDBRouter / Android NativeMediaBridge 返回 [{ verse, outgoing }] 数组（D-270）
        if (Array.isArray(data?.xrefs) && data.xrefs.length > 0) {
          return data.xrefs
            .map((row) => ({
              verse: Number(row.verse),
              incoming: [] as ScriptureXrefTarget[],
              outgoing: Array.isArray(row.outgoing) ? row.outgoing : [],
            }))
            .filter((x) => x.verse > 0 && x.outgoing.length > 0);
        }
        if (data?.xrefs && !Array.isArray(data.xrefs) && typeof data.xrefs === "object") {
          return Object.entries(data.xrefs)
            .map(([v, targets]) => ({
              verse: Number(v),
              incoming: [] as ScriptureXrefTarget[],
              outgoing: Array.isArray(targets) ? targets : [],
            }))
            .filter((x) => x.verse > 0 && x.outgoing.length > 0);
        }
      }
    } catch {
      // Fall back to static JSON
    }
  }
  const file = await remember(xrefCache, bookId, async () => {
    const raw = (await fetchJson(staticXrefsBookUrlPath(bookId))) as Partial<StaticXrefsBookFile> | null;
    if (raw?.v !== 1 || !raw.c || typeof raw.c !== "object") return null;
    return { v: 1, c: raw.c as StaticXrefsBookFile["c"] } as StaticXrefsBookFile;
  });
  if (!file) return null;
  return file.c[String(chapter)] ?? [];
}

function normalizeXrefSnippetClientText(text: string, locale: AppLocale): string {
  let out = normalizeVerseTextForHomeDisplay(text);
  if (locale === "zh-CN") {
    out = stripZhVerseDisplayNotes(out);
  }
  return out.trim() || text.trim();
}

/**
 * 浏览器端批量解析交叉引用目标经文预览：
 * 优先复用按卷静态 JSON（/scripture/{译本}/{卷}.json，CDN 缓存且不依赖服务端 fs），
 * 仅当远程译本不在静态产物中时回落 /api/read/verse-snippets。
 */
export async function loadReadXrefSnippetsClient(
  translationId: string,
  refs: ScriptureXrefTarget[],
  locale: AppLocale,
): Promise<Record<string, string>> {
  const tid = translationId.trim();
  if (!tid || refs.length === 0) return {};

  const out: Record<string, string> = {};
  const dataId = LOCAL_SUBSTITUTE_TRANSLATION_IDS[tid] ?? tid;
  const unresolved: ScriptureXrefTarget[] = [];

  const uniqueBooks = Array.from(
    new Set(refs.map((r) => r.bookId.trim().toUpperCase()).filter((b) => isSafeStaticScriptureIds(dataId, b))),
  );
  const bookFiles = new Map<string, StaticScriptureBookFile | null>();
  await Promise.all(
    uniqueBooks.map(async (b) => {
      bookFiles.set(b, await fetchBookFile(dataId, b));
    }),
  );

  for (const ref of refs) {
    const key = scriptureXrefSnippetKey(ref);
    if (out[key]) continue;
    const bookId = ref.bookId.trim().toUpperCase();
    const entries = bookFiles.get(bookId)?.c[String(ref.chapter)];
    if (entries && entries.length > 0) {
      const verses = staticScriptureEntriesToLoadedVerses(entries);
      const raw = joinVerseRangeText(verses, ref.verseStart, ref.verseEnd ?? ref.verseStart);
      if (raw) {
        out[key] = normalizeXrefSnippetClientText(raw, locale);
        continue;
      }
    }
    unresolved.push(ref);
  }

  if (unresolved.length > 0) {
    try {
      const res = await fetch("/api/read/verse-snippets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          translationId: tid,
          locale,
          refs: unresolved,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { snippets?: Record<string, string> };
        if (data.snippets) {
          Object.assign(out, data.snippets);
        }
      }
    } catch {
      /* ignore fallback error */
    }
  }

  return out;
}
