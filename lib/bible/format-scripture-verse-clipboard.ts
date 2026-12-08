import { formatVerseNumberLabel } from "@/lib/bible/resolve-same-as-previous-verse";

/** 复制到剪贴板：「书卷名 章:节 经文」 */
export function formatScriptureVerseClipboard(ref: {
  bookName: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
  text: string;
}): string {
  const body = ref.text.trim();
  const label = formatVerseNumberLabel(ref.verse, ref.verseEnd);
  return `${ref.bookName} ${ref.chapter}:${label} ${body}`.trim();
}
