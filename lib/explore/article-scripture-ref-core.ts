import { webChapterAudioBookNameEn } from "../bible/web-chapter-audio-book-names";
import { scriptureBooks } from "../bible/scripture-books";
import { figureRefKey } from "../figures/figure-ref";
import type { FigureScriptureRef } from "../figures/types";

/**
 * 文章正文里经文引用的识别共用部分（中英「收集引用」与「转成读经链接」四处同源，准则 A+）。
 * 用相对路径 import：信经正文处理链也走这里。
 */

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 书名 → bookId 表转成正则片段（长名优先，避免短名截胡）。 */
export function buildArticleBookMatcher(entries: Map<string, string>): {
  pattern: string;
  tokenToId: Map<string, string>;
} {
  const sorted = [...entries.entries()].sort((a, b) => b[0].length - a[0].length);
  return {
    pattern: sorted.map(([token]) => escapeRegex(token)).join("|"),
    tokenToId: new Map(sorted),
  };
}

const EN_BOOK_MATCHER = (() => {
  const entries = new Map<string, string>();
  for (const book of scriptureBooks) entries.set(webChapterAudioBookNameEn(book.bookId), book.bookId);
  entries.set("Song of Solomon", "SNG");
  return buildArticleBookMatcher(entries);
})();

export const EN_ARTICLE_BOOK_TOKEN_TO_ID = EN_BOOK_MATCHER.tokenToId;

/** 英文引用：`John 3:16`、`(Romans 8:28-30; 9:1)`、`(Psalm 23)`。分组：1 书名 2 章 3 节段 4 仅章。 */
export const EN_ARTICLE_SCRIPTURE_REF_RE = new RegExp(
  `(?:\\()?(${EN_BOOK_MATCHER.pattern})\\s+(?:` +
    `(\\d+)\\s*[:：]\\s*([\\d]+(?:\\s*[–\\-—]\\s*\\d+)?(?:\\s*[,;]\\s*(?:\\d+\\s*[:：]\\s*)?\\d+(?:\\s*[–\\-—]\\s*\\d+)?)*)` +
    `|` +
    `(\\d+)(?=\\s*\\))` +
    `)\\)?(?![\\d:：A-Za-z])`,
  "g",
);

function firstVerseSegment(verseSpec: string): string {
  return verseSpec.replace(/[–—]/g, "-").split(/[,;，；]/)[0]?.trim() ?? "";
}

/** 节段里的第一节（用于链接定位）。 */
export function parseFirstVerseFromSpec(verseSpec: string): number | undefined {
  const cleaned = firstVerseSegment(verseSpec);
  if (!cleaned) return undefined;
  const crossChapter = cleaned.match(/^(\d+):(\d+)/);
  if (crossChapter) {
    const verse = Number(crossChapter[2]);
    return Number.isInteger(verse) && verse >= 1 ? verse : undefined;
  }
  const range = cleaned.match(/^(\d+)-/);
  if (range) {
    const verse = Number(range[1]);
    return Number.isInteger(verse) && verse >= 1 ? verse : undefined;
  }
  const single = Number(cleaned.match(/^(\d+)/)?.[1]);
  return Number.isInteger(single) && single >= 1 ? single : undefined;
}

/** 节段里的第一段范围（无效时回落第 1 节）。 */
export function parseVerseRangeFromSpec(verseSpec: string): { verseStart: number; verseEnd?: number } {
  const cleaned = firstVerseSegment(verseSpec);
  if (!cleaned) return { verseStart: 1 };

  const crossChapter = cleaned.match(/^(\d+):(\d+(?:-\d+)?)/);
  if (crossChapter) {
    return parseVerseRangeFromSpec(crossChapter[2]!);
  }

  const rangeMatch = cleaned.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) {
    const verseStart = Number(rangeMatch[1]);
    const verseEnd = Number(rangeMatch[2]);
    if (Number.isInteger(verseStart) && verseStart >= 1 && Number.isInteger(verseEnd) && verseEnd >= verseStart) {
      return { verseStart, verseEnd };
    }
  }

  const single = Number(cleaned.match(/^(\d+)/)?.[1]);
  return { verseStart: Number.isInteger(single) && single >= 1 ? single : 1 };
}

/** 正则匹配到的书名 / 章 / 节段 → 经文引用；书名不认识或章号无效返回 null。 */
export function articleScriptureRefFromMatch(
  tokenToId: Map<string, string>,
  bookName: string | undefined,
  chapterNum: string | undefined,
  verseSpec: string | undefined,
  chapterOnly: string | undefined,
): FigureScriptureRef | null {
  const bookId = tokenToId.get((bookName || "").trim());
  if (!bookId) return null;

  const chapter = Number(chapterOnly || chapterNum);
  if (!Number.isInteger(chapter) || chapter < 1) return null;

  const { verseStart, verseEnd } = verseSpec
    ? parseVerseRangeFromSpec(verseSpec)
    : { verseStart: 1, verseEnd: undefined as number | undefined };

  return { bookId, chapter, verseStart, verseEnd };
}

/** 把代码块、行内代码、已有链接换成占位符，处理完再用 `restore` 换回。 */
export function protectMarkdownChunks(markdown: string): { text: string; restore: (s: string) => string } {
  const chunks: string[] = [];
  const text = markdown.replace(/```[\s\S]*?```|`[^`]+`|\[[^\]]+\]\([^)]+\)/g, (match) => {
    const index = chunks.push(match) - 1;
    return `\u0000PROTECTED${index}\u0000`;
  });
  const restore = (s: string) =>
    s.replace(/\u0000PROTECTED(\d+)\u0000/g, (match, indexRaw: string) => chunks[Number(indexRaw)] ?? match);
  return { text, restore };
}

/** 去重收集（按出现顺序）。 */
export function uniqueScriptureRefs(refs: Iterable<FigureScriptureRef>): FigureScriptureRef[] {
  const out: FigureScriptureRef[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const key = figureRefKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ref);
  }
  return out;
}

/** markdown 正文（跳过引用块和受保护片段）里的全部经文引用，去重。 */
export function collectArticleScriptureRefsFromMarkdown(
  markdown: string,
  findInText: (line: string) => FigureScriptureRef[],
): FigureScriptureRef[] {
  if (!markdown.trim()) return [];
  const { text } = protectMarkdownChunks(markdown);
  return uniqueScriptureRefs(
    text.split("\n").flatMap((line) => (line.startsWith(">") ? [] : findInText(line))),
  );
}
