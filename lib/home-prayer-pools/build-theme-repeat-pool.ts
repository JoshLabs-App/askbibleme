import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import type { VerseRef } from "@/lib/bible/verse-ref";
import { scriptureBooks } from "@/lib/bible/scripture-books";
import {
  getReaderVerseThemesDatabase,
  readerVerseThemesSqlitePath,
} from "@/lib/scripture/reader-verse-themes-db";
import {
  listThemeRepeatPoolSourceRows,
  type VerseRepeatRankSortBy,
} from "@/lib/scripture/reader-verse-repeat-rank";
import { themeRepeatPoolScopeId } from "@/lib/scripture/theme-repeat-pool-scope-id";
import {
  parsePoolVerseKey,
  readPoolTranslations,
  resolvePoolVerseTexts,
  writePoolManifestAndChunks,
  type ResolvedPoolVerse,
} from "@/lib/home-prayer-pools/pool-writer-shared";
import { verseKeyFromVerseRef } from "@/lib/home-prayer-pools/verse-key-from-ref";
import {
  readThemeRepeatAllowlistVerseKeys,
  writeThemeRepeatAllowlist,
  type ThemeRepeatAllowlistRow,
} from "@/lib/home-prayer-pools/theme-repeat-allowlist";
import { EXPLORE_HOME_VERSE_POOL_VERSE_KEYS } from "@/lib/explore/explore-home-verse-pool-verse-keys";

const bookNumberById = new Map(scriptureBooks.map((b) => [b.bookId, b.bookNumber]));
const CJK_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
const INCOMPLETE_CJK_END_RE = /[，；：、]\s*$/;

function stripTailQuotes(text: string): string {
  return text.replace(/[」』”"\)\]）】〕〉》]+$/g, "").trimEnd();
}

function isLikelyIncompleteCjkSingleLine(entry: HomeVerseEntry): boolean {
  if (!entry.lines?.length) return true;
  if (entry.lines.length > 1) return false;
  const line = stripTailQuotes(entry.lines[0] ?? "").trim();
  if (!line || !CJK_CHAR_RE.test(line)) return false;
  return INCOMPLETE_CJK_END_RE.test(line);
}

type WriteThemeRepeatPrayerPoolOptions = {
  minCount: number;
  maxCount?: number;
  cap?: number;
  /** 兼容旧行为：补入 explore 兜底经文。严格排行包可关闭。 */
  includeExploreSeeds?: boolean;
  /** 静态池条目顺序：默认 repeat（次数降序）；菜单池用 book（书卷顺序）。 */
  sortBy?: VerseRepeatRankSortBy;
};

type WriteThemeRepeatPrayerPoolResult = {
  scopeId: string;
  minCount: number;
  verseCount: number;
  chunkCount: number;
  skippedResolve: number;
  forcedExploreAdds: number;
};

/**
 * 依主题库收录次数生成静态祷告池：`public/data/home-prayer-pools/theme-repeat-ge{N}/`。
 * 正文仅来自圣经库（cuv-simp / kjv 等），不读主题库 verse_text。
 */
export async function writeThemeRepeatPrayerPool(
  cwd: string,
  options: WriteThemeRepeatPrayerPoolOptions,
): Promise<WriteThemeRepeatPrayerPoolResult> {
  const minCount = Math.max(1, Math.floor(options.minCount));
  const scopeId = themeRepeatPoolScopeId(minCount);
  const dbPath = readerVerseThemesSqlitePath(cwd);
  const fs = await import("node:fs");
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `未找到 ${readerVerseThemesSqlitePath(cwd)}。请先运行 npm run import:reader-verse-themes`,
    );
  }
  const db = await getReaderVerseThemesDatabase(cwd);
  if (!db) throw new Error("无法打开 reader-verse-themes.sqlite");

  const mtimeMs = fs.statSync(dbPath).mtimeMs;
  const sortBy = options.sortBy ?? "repeat";
  const sourceRows = listThemeRepeatPoolSourceRows(db, {
    minCount,
    maxCount: options.maxCount,
    cap: options.cap,
    mtimeMs,
    sortBy,
  });
  const sourceRowByVerseKey = new Map<string, (typeof sourceRows)[number]>();
  for (const row of sourceRows) {
    const key = verseKeyFromVerseRef({
      bookId: row.bookId,
      chapter: row.chapter,
      verseStart: row.verse,
      verseEnd: row.verse,
    });
    sourceRowByVerseKey.set(key, row);
  }
  const allowlistVerseKeys = readThemeRepeatAllowlistVerseKeys(cwd, scopeId);
  const sourceRowsFiltered =
    allowlistVerseKeys == null
      ? sourceRows
      : sourceRows.filter((row) =>
          allowlistVerseKeys.has(
            verseKeyFromVerseRef({
              bookId: row.bookId,
              chapter: row.chapter,
              verseStart: row.verse,
              verseEnd: row.verse,
            }),
          ),
        );
  const selectedVerseKeys = new Set(
    sourceRowsFiltered.map((row) =>
      verseKeyFromVerseRef({
        bookId: row.bookId,
        chapter: row.chapter,
        verseStart: row.verse,
        verseEnd: row.verse,
      }),
    ),
  );
  const includeExploreSeeds = options.includeExploreSeeds ?? true;
  const sourceRowsWithExplore = [...sourceRowsFiltered];
  let forcedExploreAdds = 0;
  if (includeExploreSeeds) {
    for (const exploreVerseKey of EXPLORE_HOME_VERSE_POOL_VERSE_KEYS) {
      if (selectedVerseKeys.has(exploreVerseKey)) continue;
      const fromRank = sourceRowByVerseKey.get(exploreVerseKey);
      if (fromRank) {
        sourceRowsWithExplore.push(fromRank);
        selectedVerseKeys.add(exploreVerseKey);
        forcedExploreAdds += 1;
        continue;
      }
      const parsed = parsePoolVerseKey(exploreVerseKey);
      if (!parsed) continue;
      sourceRowsWithExplore.push({
        repeatCount: Math.max(1, minCount),
        bookId: parsed.bookId,
        chapter: parsed.chapter,
        verse: parsed.verseStart,
      });
      selectedVerseKeys.add(exploreVerseKey);
      forcedExploreAdds += 1;
    }
  }
  if (sortBy === "book") {
    sourceRowsWithExplore.sort(
      (a, b) =>
        (bookNumberById.get(a.bookId) ?? 999) - (bookNumberById.get(b.bookId) ?? 999) ||
        a.chapter - b.chapter ||
        a.verse - b.verse,
    );
  } else {
    sourceRowsWithExplore.sort(
      (a, b) =>
        b.repeatCount - a.repeatCount ||
        a.bookId.localeCompare(b.bookId, "en") ||
        a.chapter - b.chapter ||
        a.verse - b.verse,
    );
  }

  const metaPath = path.join(cwd, "data", "scripture", `${scopeId}-meta.json`);
  mkdirSync(path.dirname(metaPath), { recursive: true });
  writeFileSync(
    metaPath,
    `${JSON.stringify(
      {
        version: 1 as const,
        scopeId,
        minCount,
        maxCount: options.maxCount ?? null,
        cap: options.cap ?? null,
        verseCount: sourceRowsWithExplore.length,
        rows: sourceRowsWithExplore,
      },
      null,
      0,
    )}\n`,
    "utf8",
  );

  const translations = readPoolTranslations(cwd);
  const resolved: ResolvedPoolVerse[] = [];
  const allowlistRows: ThemeRepeatAllowlistRow[] = [];
  let skippedResolve = 0;

  for (const row of sourceRowsWithExplore) {
    const ref: VerseRef = {
      bookId: row.bookId,
      chapter: row.chapter,
      verseStart: row.verse,
      verseEnd: row.verse,
    };
    const verseKey = verseKeyFromVerseRef(ref);
    const texts = await resolvePoolVerseTexts(cwd, ref, translations);
    if (!texts) {
      skippedResolve += 1;
      continue;
    }
    const zhDefault = texts.locales["zh-CN"];
    if (isLikelyIncompleteCjkSingleLine(zhDefault)) {
      skippedResolve += 1;
      continue;
    }
    allowlistRows.push({
      verseKey,
      repeatCount: Math.max(1, row.repeatCount),
      reference: zhDefault.ref,
      text: zhDefault.lines.join(" "),
    });
    resolved.push({
      verseKey,
      weight: Math.max(1, row.repeatCount),
      ...texts,
    });
  }

  const chunkCount = writePoolManifestAndChunks(cwd, scopeId, resolved);

  if (allowlistVerseKeys == null) {
    const filePath = writeThemeRepeatAllowlist(cwd, scopeId, allowlistRows);
    console.log(
      `[theme-repeat-pool] created allowlist at ${filePath} (${allowlistRows.length} rows)`,
    );
  }

  return {
    scopeId,
    minCount,
    verseCount: resolved.length,
    chunkCount,
    skippedResolve,
    forcedExploreAdds,
  };
}
