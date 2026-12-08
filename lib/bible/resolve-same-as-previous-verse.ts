/** 译本中「本节同上一节」占位（简/繁/OTB 等）。英文等译本通常有完整正文，不在此列。 */
const SAME_AS_PREVIOUS_VERSE_PATTERNS = [
  /^[\s]*[并並併][于於]上[节節][。.]?[\s]*$/,
  /^[\s]*[（(][见見]上[节節][）)][。.]?[\s]*$/,
] as const;

export function isSameAsPreviousVerseMarker(text: string): boolean {
  const t = text.trim();
  return SAME_AS_PREVIOUS_VERSE_PATTERNS.some((re) => re.test(t));
}

/** 格式化节号显示（单节 `2`，合并节区间 `2-3` / `6-8`）。 */
export function formatVerseNumberLabel(verseStart: number, verseEnd?: number): string {
  if (verseEnd != null && verseEnd > verseStart) {
    return `${verseStart}-${verseEnd}`;
  }
  return String(verseStart);
}

export type DisplayChapterVerse<T extends { verse: number; text: string }> = T & {
  verseEnd: number;
  verseLabel: string;
  coveredVerses: number[];
};

/** 展示层折叠紧跟上一节的「并于上节」占位，并将节号合并为 `2-3` / `6-8`。 */
export function collapseMergedChapterVerses<T extends { verse: number; text: string }>(
  verses: readonly T[],
): DisplayChapterVerse<T>[] {
  const out: DisplayChapterVerse<T>[] = [];
  for (const v of verses) {
    if (isSameAsPreviousVerseMarker(v.text) && out.length > 0) {
      const prev = out[out.length - 1]!;
      prev.coveredVerses.push(v.verse);
      if (v.verse > prev.verseEnd) prev.verseEnd = v.verse;
      prev.verseLabel = formatVerseNumberLabel(prev.verse, prev.verseEnd);
      continue;
    }
    out.push({
      ...v,
      verseEnd: v.verse,
      verseLabel: String(v.verse),
      coveredVerses: [v.verse],
    });
  }
  return out;
}

/** 将合并块内覆盖的每个节号映射到主节号（如 `2 -> 2`, `3 -> 2`）。 */
export function buildVerseToPrimaryMap(
  displayVerses: readonly { verse: number; coveredVerses: readonly number[] }[],
): Map<number, number> {
  const map = new Map<number, number>();
  for (const dv of displayVerses) {
    for (const v of dv.coveredVerses) {
      map.set(v, dv.verse);
    }
  }
  return map;
}

/**
 * 解析目标节号列表的正文：若某节为「并于上节」占位则向前回溯源节号，
 * 并按源节号去重，避免连续引用（如 `6:1-3`）重复输出同一节或拼入占位词。
 */
export function extractResolvedVerseRangeTexts(
  chapterVerses: readonly { verse: number; text: string }[],
  targetVerses: readonly number[],
): string[] {
  const byVerse = new Map<number, string>();
  for (const row of chapterVerses) {
    byVerse.set(row.verse, row.text);
  }
  const emittedSourceVerses = new Set<number>();
  const out: string[] = [];

  for (const v of targetVerses) {
    const raw = byVerse.get(v);
    if (raw == null) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (!isSameAsPreviousVerseMarker(trimmed)) {
      if (!emittedSourceVerses.has(v)) {
        emittedSourceVerses.add(v);
        out.push(trimmed);
      }
      continue;
    }

    for (let prev = v - 1; prev >= 1; prev -= 1) {
      const hit = byVerse.get(prev);
      if (!hit) continue;
      const prevTrimmed = hit.trim();
      if (!prevTrimmed || isSameAsPreviousVerseMarker(prevTrimmed)) continue;
      if (!emittedSourceVerses.has(prev)) {
        emittedSourceVerses.add(prev);
        out.push(prevTrimmed);
      }
      break;
    }
  }
  return out;
}

/** 若目标节范围末尾紧跟「并于上节」占位，向外延伸到被并入的最后一节（如 `6:2` -> `3`、`8:6` -> `8`）。 */
export function expandMergedVerseEnd(
  chapterVerses: readonly { verse: number; text: string }[],
  verseStart: number,
  verseEnd: number = verseStart,
): number {
  let end = verseEnd >= verseStart ? verseEnd : verseStart;
  const byVerse = new Map<number, string>();
  for (const row of chapterVerses) {
    byVerse.set(row.verse, row.text);
  }
  for (let next = end + 1; ; next += 1) {
    const hit = byVerse.get(next);
    if (!hit || !isSameAsPreviousVerseMarker(hit)) break;
    end = next;
  }
  return end;
}

/** 「并于上节 / 併於上節 / （见上节）」等占位：向前回溯到最近可展示正文。 */
export function resolveSameAsPreviousVerseText(
  verse: number,
  rawText: string,
  verseTextByVerse: ReadonlyMap<number, string>,
): string {
  if (!isSameAsPreviousVerseMarker(rawText)) return rawText;
  for (let prev = verse - 1; prev >= 1; prev -= 1) {
    const hit = verseTextByVerse.get(prev);
    if (!hit) continue;
    const t = hit.trim();
    if (!t || isSameAsPreviousVerseMarker(t)) continue;
    return hit;
  }
  return rawText;
}
