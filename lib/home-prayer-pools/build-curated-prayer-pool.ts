import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AppLocale } from "@/lib/i18n/config";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import type { VerseRef } from "@/lib/bible/verse-ref";
import { loadChapterFromTranslation } from "@/lib/bible/load-chapter-from-default-translation";
import { expandMergedVerseEnd } from "@/lib/bible/resolve-same-as-previous-verse";
import { resolveVerseRefToHomeEntry } from "@/lib/bible/resolve-verse-range-for-display";
import { readTranslationsIndexSync } from "@/lib/bible/translations-store";
import { HOME_PRAYER_POOL_CHUNK_SIZE } from "@/lib/home-prayer-pools/constants";
import type { HomePrayerChunkV1, HomePrayerManifestV1 } from "@/lib/home-prayer-pools/types";
import { verseKeyFromVerseRef } from "@/lib/home-prayer-pools/verse-key-from-ref";
import { EXPLORE_CURATED_700_VERSE_KEYS } from "@/lib/explore/explore-curated-700-verse-keys";
import {
  EXPLORE_CURATED_700_POOL_SCOPE_ID,
  EXPLORE_CURATED_700_TARGET_COUNT,
} from "@/lib/scripture/explore-curated-pool-scope-id";

const HOME_POOL_ZH_TRANSLATION_IDS = ["cuv-simp", "cuv-trad"] as const;
const HOME_POOL_EN_TRANSLATION_IDS = ["web-en", "kjv", "bbe-en"] as const;

function translationIdsPresent(
  index: ReturnType<typeof readTranslationsIndexSync>,
  ids: readonly string[],
): string[] {
  return ids.filter((id) => index.translations.some((t) => t.id === id));
}

function poolOutDir(cwd: string, scopeId: string): string {
  return path.join(cwd, "public", "data", "home-prayer-pools", scopeId);
}

function parseVerseKey(verseKey: string): VerseRef | null {
  const m = /^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(verseKey.trim().toUpperCase());
  if (!m) return null;
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  if (!Number.isInteger(chapter) || chapter < 1 || !Number.isInteger(verse) || verse < 1) return null;
  return {
    bookId: m[1]!,
    chapter,
    verseStart: verse,
    verseEnd: verse,
  };
}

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

  const index = readTranslationsIndexSync(cwd);
  const zhTids = translationIdsPresent(index, HOME_POOL_ZH_TRANSLATION_IDS);
  const enTids = translationIdsPresent(index, HOME_POOL_EN_TRANSLATION_IDS);
  const defaultZhTid = zhTids.includes("cuv-simp") ? "cuv-simp" : zhTids[0];
  const defaultEnTid = enTids.includes("web-en") ? "web-en" : enTids[0];
  if (!defaultZhTid || !defaultEnTid) {
    throw new Error("需要 cuv-simp/cuv-trad 与 WEB 等英文译本方可生成池。");
  }

  const resolved: {
    verseKey: string;
    weight: number;
    locales: Record<AppLocale, HomeVerseEntry>;
    byTranslationId: Record<string, HomeVerseEntry>;
  }[] = [];
  let skippedResolve = 0;

  for (const verseKey of verseKeys) {
    const ref = parseVerseKey(verseKey);
    if (!ref) {
      skippedResolve += 1;
      continue;
    }
    const normalizedKey = verseKeyFromVerseRef(ref);
    const cuvChapter = await loadChapterFromTranslation(cwd, ref.bookId, ref.chapter, defaultZhTid);
    const baseEnd = ref.verseEnd ?? ref.verseStart;
    const effectiveEnd = cuvChapter
      ? expandMergedVerseEnd(cuvChapter.verses, ref.verseStart, baseEnd)
      : baseEnd;
    const effectiveRef: VerseRef =
      effectiveEnd > baseEnd ? { ...ref, verseEnd: effectiveEnd } : ref;
    const byTranslationId: Record<string, HomeVerseEntry> = {};
    for (const tid of zhTids) {
      const entry = await resolveVerseRefToHomeEntry(cwd, { ...effectiveRef, translationId: tid }, "zh-CN");
      if (entry?.lines?.length) byTranslationId[tid] = entry;
    }
    for (const tid of enTids) {
      const entry = await resolveVerseRefToHomeEntry(cwd, { ...effectiveRef, translationId: tid }, "en");
      if (entry?.lines?.length) byTranslationId[tid] = entry;
    }
    const zhDefault = byTranslationId[defaultZhTid];
    const zhTwDefault = byTranslationId["cuv-trad"] ?? zhDefault;
    const enDefault = byTranslationId[defaultEnTid];
    if (!zhDefault?.lines?.length || !enDefault?.lines?.length) {
      skippedResolve += 1;
      continue;
    }
    resolved.push({
      verseKey: normalizedKey,
      weight: 1,
      locales: { "zh-CN": zhDefault, "zh-TW": zhTwDefault, en: enDefault },
      byTranslationId,
    });
  }

  const chunkSize = HOME_PRAYER_POOL_CHUNK_SIZE;
  const entries: HomePrayerManifestV1["entries"] = [];
  for (let i = 0; i < resolved.length; i++) {
    entries.push({
      verseKey: resolved[i]!.verseKey,
      weight: resolved[i]!.weight,
      chunkIndex: Math.floor(i / chunkSize),
    });
  }

  const manifest: HomePrayerManifestV1 = {
    version: 1,
    scopeId,
    chunkSize,
    entries,
    bootstrapVerseKeys: resolved.slice(0, 40).map((r) => r.verseKey),
  };

  const out = poolOutDir(cwd, scopeId);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "manifest.json"), `${JSON.stringify(manifest)}\n`, "utf8");

  let chunkCount = 0;
  if (resolved.length > 0) {
    chunkCount = Math.ceil(resolved.length / chunkSize);
    for (let ci = 0; ci < chunkCount; ci++) {
      const slice = resolved.slice(ci * chunkSize, ci * chunkSize + chunkSize);
      const chunk: HomePrayerChunkV1 = {
        version: 1,
        scopeId,
        chunkIndex: ci,
        verses: slice,
      };
      writeFileSync(path.join(out, `chunk-${ci}.json`), `${JSON.stringify(chunk)}\n`, "utf8");
    }
    for (const name of readdirSync(out)) {
      const m = /^chunk-(\d+)\.json$/.exec(name);
      if (m && Number(m[1]) >= chunkCount) {
        unlinkSync(path.join(out, name));
      }
    }
  }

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
