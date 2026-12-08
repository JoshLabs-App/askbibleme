import type { VerseRef } from "@/lib/bible/verse-ref";
import { extractResolvedVerseRangeTexts } from "@/lib/bible/resolve-same-as-previous-verse";

export function scriptureXrefSnippetKey(ref: VerseRef): string {
  const end = ref.verseEnd ?? ref.verseStart;
  return `${ref.bookId}:${ref.chapter}:${ref.verseStart}:${end}`;
}

/** 从一章经文中拼接连续经节正文（xref 列表展示用），自动折叠并节占位。 */
export function joinVerseRangeText(
  verses: { verse: number; text: string }[],
  verseStart: number,
  verseEnd: number,
): string {
  const end = verseEnd >= verseStart ? verseEnd : verseStart;
  const targets = verses
    .filter((v) => v.verse >= verseStart && v.verse <= end)
    .map((v) => v.verse);
  return extractResolvedVerseRangeTexts(verses, targets).join(" ");
}
