import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AppLocale } from "@/lib/i18n/config";
import type { HomeVerseEntry } from "@/lib/i18n/home-verses";
import type { VerseRef } from "@/lib/bible/verse-ref";
import { resolveVerseRefToHomeEntry } from "@/lib/bible/resolve-verse-range-for-display";
import { readTranslationsIndexSync } from "@/lib/bible/translations-store";
import { HOME_PRAYER_POOL_CHUNK_SIZE } from "@/lib/home-prayer-pools/constants";
import type { HomePrayerChunkV1, HomePrayerManifestV1 } from "@/lib/home-prayer-pools/types";

/**
 * 静态祷告池生成器共用部分（精选池 build-curated / 主题次数池 build-theme-repeat 同源，准则 A+）。
 * 只在构建脚本里用（node:fs）。
 */

const HOME_POOL_ZH_TRANSLATION_IDS = ["cuv-simp", "cuv-trad"] as const;
const HOME_POOL_EN_TRANSLATION_IDS = ["web-en", "kjv", "bbe-en"] as const;

export type ResolvedPoolVerse = {
  verseKey: string;
  weight: number;
  locales: Record<AppLocale, HomeVerseEntry>;
  byTranslationId: Record<string, HomeVerseEntry>;
};

export type PoolTranslations = {
  zhTids: string[];
  enTids: string[];
  defaultZhTid: string;
  defaultEnTid: string;
};

export function parsePoolVerseKey(verseKey: string): VerseRef | null {
  const m = /^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(verseKey.trim().toUpperCase());
  if (!m) return null;
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  if (!Number.isInteger(chapter) || chapter < 1 || !Number.isInteger(verse) || verse < 1) return null;
  return { bookId: m[1]!, chapter, verseStart: verse, verseEnd: verse };
}

/** 本机已装的中英译本，以及默认显示用的那一本；缺译本直接抛错。 */
export function readPoolTranslations(cwd: string): PoolTranslations {
  const index = readTranslationsIndexSync(cwd);
  const present = (ids: readonly string[]) => ids.filter((id) => index.translations.some((t) => t.id === id));
  const zhTids = present(HOME_POOL_ZH_TRANSLATION_IDS);
  const enTids = present(HOME_POOL_EN_TRANSLATION_IDS);
  const defaultZhTid = zhTids.includes("cuv-simp") ? "cuv-simp" : zhTids[0];
  const defaultEnTid = enTids.includes("web-en") ? "web-en" : enTids[0];
  if (!defaultZhTid || !defaultEnTid) {
    throw new Error("需要 cuv-simp/cuv-trad 与 WEB 等英文译本方可生成池。");
  }
  return { zhTids, enTids, defaultZhTid, defaultEnTid };
}

/** 一节经文按全部译本取正文；默认中文或英文取不到时返回 null。 */
export async function resolvePoolVerseTexts(
  cwd: string,
  ref: VerseRef,
  t: PoolTranslations,
): Promise<{
  byTranslationId: Record<string, HomeVerseEntry>;
  locales: Record<AppLocale, HomeVerseEntry>;
} | null> {
  const byTranslationId: Record<string, HomeVerseEntry> = {};
  for (const tid of t.zhTids) {
    const entry = await resolveVerseRefToHomeEntry(cwd, { ...ref, translationId: tid }, "zh-CN");
    if (entry?.lines?.length) byTranslationId[tid] = entry;
  }
  for (const tid of t.enTids) {
    const entry = await resolveVerseRefToHomeEntry(cwd, { ...ref, translationId: tid }, "en");
    if (entry?.lines?.length) byTranslationId[tid] = entry;
  }
  const zhDefault = byTranslationId[t.defaultZhTid];
  const enDefault = byTranslationId[t.defaultEnTid];
  if (!zhDefault?.lines?.length || !enDefault?.lines?.length) return null;
  const zhTwDefault = byTranslationId["cuv-trad"] ?? zhDefault;
  return { locales: { "zh-CN": zhDefault, "zh-TW": zhTwDefault, en: enDefault }, byTranslationId };
}

/** 写 `public/data/home-prayer-pools/<scopeId>/` 的 manifest + chunk，并删掉多余的旧 chunk。返回 chunk 数。 */
export function writePoolManifestAndChunks(cwd: string, scopeId: string, resolved: ResolvedPoolVerse[]): number {
  const chunkSize = HOME_PRAYER_POOL_CHUNK_SIZE;
  const manifest: HomePrayerManifestV1 = {
    version: 1,
    scopeId,
    chunkSize,
    entries: resolved.map((r, i) => ({ verseKey: r.verseKey, weight: r.weight, chunkIndex: Math.floor(i / chunkSize) })),
    bootstrapVerseKeys: resolved.slice(0, 40).map((r) => r.verseKey),
  };

  const out = path.join(cwd, "public", "data", "home-prayer-pools", scopeId);
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, "manifest.json"), `${JSON.stringify(manifest)}\n`, "utf8");

  if (resolved.length === 0) return 0;
  const chunkCount = Math.ceil(resolved.length / chunkSize);
  for (let ci = 0; ci < chunkCount; ci++) {
    const chunk: HomePrayerChunkV1 = {
      version: 1,
      scopeId,
      chunkIndex: ci,
      verses: resolved.slice(ci * chunkSize, ci * chunkSize + chunkSize),
    };
    writeFileSync(path.join(out, `chunk-${ci}.json`), `${JSON.stringify(chunk)}\n`, "utf8");
  }
  for (const name of readdirSync(out)) {
    const m = /^chunk-(\d+)\.json$/.exec(name);
    if (m && Number(m[1]) >= chunkCount) unlinkSync(path.join(out, name));
  }
  return chunkCount;
}
