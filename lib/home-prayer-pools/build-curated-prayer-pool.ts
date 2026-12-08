import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VerseRef } from "@/lib/bible/verse-ref";
import { loadChapterFromTranslation } from "@/lib/bible/load-chapter-from-default-translation";
import { expandMergedVerseEnd } from "@/lib/bible/resolve-same-as-previous-verse";
import {
  parsePoolVerseKey,
  readPoolTranslations,
  resolvePoolVerseTexts,
  writePoolManifestAndChunks,
  type ResolvedPoolVerse,
} from "@/lib/home-prayer-pools/pool-writer-shared";
import { verseKeyFromVerseRef } from "@/lib/home-prayer-pools/verse-key-from-ref";
import { EXPLORE_CURATED_700_VERSE_KEYS } from "@/lib/explore/explore-curated-700-verse-keys";
import {
  EXPLORE_CURATED_700_POOL_SCOPE_ID,
  EXPLORE_CURATED_700_TARGET_COUNT,
} from "@/lib/scripture/explore-curated-pool-scope-id";

type WriteCuratedPrayerPoolResult = {
  scopeId: string;
  verseCount: number;
  chunkCount: number;
  skippedResolve: number;
};

/**
 * 从固定 verseKey 列表生成静态祷告池（探索默认 700 句等）。
 */
export async function writeCuratedPrayerPool(
  cwd: string,
  options: {
    scopeId?: string;
    verseKeys?: readonly string[];
  } = {},
): Promise<WriteCuratedPrayerPoolResult> {
  const scopeId = options.scopeId ?? EXPLORE_CURATED_700_POOL_SCOPE_ID;
  const verseKeys = options.verseKeys ?? EXPLORE_CURATED_700_VERSE_KEYS;
  if (verseKeys.length !== EXPLORE_CURATED_700_TARGET_COUNT && scopeId === EXPLORE_CURATED_700_POOL_SCOPE_ID) {
    throw new Error(
      `writeCuratedPrayerPool expected ${EXPLORE_CURATED_700_TARGET_COUNT} keys, got ${verseKeys.length}`,
    );
  }

  const translations = readPoolTranslations(cwd);
  const resolved: ResolvedPoolVerse[] = [];
  let skippedResolve = 0;

  for (const verseKey of verseKeys) {
    const ref = parsePoolVerseKey(verseKey);
    if (!ref) {
      skippedResolve += 1;
      continue;
    }
    const normalizedKey = verseKeyFromVerseRef(ref);
    const cuvChapter = await loadChapterFromTranslation(cwd, ref.bookId, ref.chapter, translations.defaultZhTid);
    const baseEnd = ref.verseEnd ?? ref.verseStart;
    const effectiveEnd = cuvChapter
      ? expandMergedVerseEnd(cuvChapter.verses, ref.verseStart, baseEnd)
      : baseEnd;
    const effectiveRef: VerseRef =
      effectiveEnd > baseEnd ? { ...ref, verseEnd: effectiveEnd } : ref;
    const texts = await resolvePoolVerseTexts(cwd, effectiveRef, translations);
    if (!texts) {
      skippedResolve += 1;
      continue;
    }
    resolved.push({
      verseKey: normalizedKey,
      weight: 1,
      ...texts,
    });
  }

  const chunkCount = writePoolManifestAndChunks(cwd, scopeId, resolved);

  const metaPath = path.join(cwd, "data", "scripture", `${scopeId}-meta.json`);
  mkdirSync(path.dirname(metaPath), { recursive: true });
  writeFileSync(
    metaPath,
    `${JSON.stringify(
      {
        version: 1 as const,
        scopeId,
        verseCount: resolved.length,
        verseKeys: resolved.map((r) => r.verseKey),
      },
      null,
      0,
    )}\n`,
    "utf8",
  );

  return {
    scopeId,
    verseCount: resolved.length,
    chunkCount,
    skippedResolve,
  };
}
