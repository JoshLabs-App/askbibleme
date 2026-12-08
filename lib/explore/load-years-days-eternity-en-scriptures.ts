import { loadChapterFromTranslation } from "@/lib/bible/load-chapter-from-default-translation";
import { getScriptureBookDisplayName } from "@/lib/bible/scripture-book-display-name";
import { parseZhRefParts, type RefVersePart } from "@/lib/explore/explore-scripture-ref-parse";
import { filterEternityScriptures } from "@/lib/explore/years-days-eternity-blocks";
import { YEARS_DAYS_ETERNITY_EN } from "@/lib/explore/years-days-eternity-content-en";
import { YEARS_DAYS_ETERNITY_ZH } from "@/lib/explore/years-days-eternity-content";
import type { AppLocale } from "@/lib/i18n/config";

function formatRefPart(part: RefVersePart): string {
  return part.start === part.end ? `${part.start}` : `${part.start}-${part.end}`;
}

function localizeRefLabel(rawRef: string, locale: AppLocale): string {
  if (locale !== "en") return rawRef;
  const parsed = parseZhRefParts(rawRef);
  if (!parsed) return rawRef;
  const book = getScriptureBookDisplayName(parsed.bookId, locale);
  const uniqueChapters = Array.from(new Set(parsed.parts.map((p) => p.chapter)));
  if (uniqueChapters.length === 1) {
    const chapter = uniqueChapters[0];
    const spec = parsed.parts.map((p) => formatRefPart(p)).join(",");
    return `${book} ${chapter}:${spec}`;
  }
  const spec = parsed.parts.map((p) => `${p.chapter}:${formatRefPart(p)}`).join(", ");
  return `${book} ${spec}`;
}

export async function loadYearsDaysEternityEnScriptureOverrides(locale: AppLocale) {
  if (locale !== "en") {
    return { enScriptureBodyByRef: undefined, enRefLabelByRaw: undefined };
  }

  const cwd = process.cwd();
  const fullScriptureSections = YEARS_DAYS_ETERNITY_EN.sections.map((section) => {
    const source = YEARS_DAYS_ETERNITY_ZH.sections.find((s) => s.id === section.id);
    return source ? { ...section, blocks: source.blocks } : section;
  });

  const refs = Array.from(
    new Set(fullScriptureSections.flatMap((section) => filterEternityScriptures(section.blocks)).map((b) => b.ref)),
  );

  const chapterCache = new Map<string, Awaited<ReturnType<typeof loadChapterFromTranslation>>>();
  const enScriptureBodyByRef: Record<string, string> = {};

  for (const ref of refs) {
    const parsed = parseZhRefParts(ref);
    if (!parsed) continue;
    const lines: string[] = [];
    for (const part of parsed.parts) {
      const chapterKey = `${parsed.bookId}:${part.chapter}`;
      if (!chapterCache.has(chapterKey)) {
        const loaded = await loadChapterFromTranslation(cwd, parsed.bookId, part.chapter, "kjv");
        chapterCache.set(chapterKey, loaded);
      }
      const loaded = chapterCache.get(chapterKey);
      if (!loaded) continue;
      for (const verse of loaded.verses) {
        if (verse.verse >= part.start && verse.verse <= part.end) {
          lines.push(verse.text);
        }
      }
    }
    if (lines.length > 0) {
      enScriptureBodyByRef[ref] = lines.map((l) => l.trim()).filter(Boolean).join(" ");
    }
  }

  const enRefLabelByRaw = Object.fromEntries(refs.map((ref) => [ref, localizeRefLabel(ref, locale)]));
  return { enScriptureBodyByRef, enRefLabelByRaw };
}
