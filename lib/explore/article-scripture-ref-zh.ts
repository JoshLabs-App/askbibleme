import { scriptureBooks } from "@/lib/bible/scripture-books";
import { NARROW_GATE_BOOK_ABBR_TO_ID } from "@/lib/explore/narrow-gate-content";
import { PRAISE_WORSHIP_BOOK_ABBR_TO_ID } from "@/lib/explore/praise-worship-content";
import { PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID } from "@/lib/explore/prayer-scripture-content";
import { WORD_OF_GOD_BOOK_ABBR_TO_ID } from "@/lib/explore/word-of-god-content";
import {
  articleScriptureRefFromMatch,
  buildArticleBookMatcher,
  collectArticleScriptureRefsFromMarkdown,
  uniqueScriptureRefs,
} from "@/lib/explore/article-scripture-ref-core";
import type { FigureScriptureRef } from "@/lib/figures/types";

export { parseFirstVerseFromSpec } from "@/lib/explore/article-scripture-ref-core";

/** 文章里常见写法；优先于简称，避免「书」「加」等单字误匹配。 */
const ARTICLE_BOOK_ALIASES: Record<string, string> = {
  丹尼尔书: "DAN",
  但以理书: "DAN",
  俄巴底亚书: "OBA",
  约珥书: "JOL",
  阿摩司书: "AMO",
  弥迦书: "MIC",
  那鸿书: "NAM",
  哈巴谷书: "HAB",
  西番雅书: "ZEP",
  哈该书: "HAG",
  撒迦利亚书: "ZEC",
  玛拉基书: "MAL",
};

function buildBookEntries(): Map<string, string> {
  const entries = new Map<string, string>();
  for (const book of scriptureBooks) {
    entries.set(book.bookName, book.bookId);
  }
  for (const map of [
    PRAYER_SCRIPTURE_BOOK_ABBR_TO_ID,
    WORD_OF_GOD_BOOK_ABBR_TO_ID,
    NARROW_GATE_BOOK_ABBR_TO_ID,
    PRAISE_WORSHIP_BOOK_ABBR_TO_ID,
  ]) {
    for (const [token, bookId] of Object.entries(map)) {
      if (token.length <= 1) continue;
      if (!entries.has(token)) entries.set(token, bookId);
    }
  }
  for (const [token, bookId] of Object.entries(ARTICLE_BOOK_ALIASES)) {
    entries.set(token, bookId);
  }
  return entries;
}

const { pattern: BOOK_PATTERN, tokenToId: TOKEN_TO_ID } = buildArticleBookMatcher(buildBookEntries());

/** 匹配中文经卷引用（含《》与无书名号、章-only）。 */
export const ZH_ARTICLE_SCRIPTURE_REF_RE = new RegExp(
  `(?:《(${BOOK_PATTERN})》|(${BOOK_PATTERN}))\\s*(?:` +
    `(\\d+)\\s*[:：]\\s*([\\d]+(?:\\s*[–\\-—]\\s*\\d+)?(?:\\s*[,;，；]\\s*(?:\\d+\\s*[:：]\\s*)?\\d+(?:\\s*[–\\-—]\\s*\\d+)?)*)` +
    `|` +
    `(\\d+)\\s*章` +
    `)(?![\\d:：章])`,
  "g",
);

export function parseZhArticleScriptureRefMatch(
  full: string,
  guillemetBook: string | undefined,
  plainBook: string | undefined,
  chapterNum: string | undefined,
  verseSpec: string | undefined,
  chapterOnly: string | undefined,
): FigureScriptureRef | null {
  return articleScriptureRefFromMatch(TOKEN_TO_ID, guillemetBook || plainBook, chapterNum, verseSpec, chapterOnly);
}

export function findZhArticleScriptureRefsInText(text: string): FigureScriptureRef[] {
  const refs: FigureScriptureRef[] = [];
  for (const match of text.matchAll(ZH_ARTICLE_SCRIPTURE_REF_RE)) {
    const parsed = parseZhArticleScriptureRefMatch(match[0], match[1], match[2], match[3], match[4], match[5]);
    if (parsed) refs.push(parsed);
  }
  return uniqueScriptureRefs(refs);
}

export function collectZhArticleScriptureRefsFromMarkdown(markdown: string): FigureScriptureRef[] {
  return collectArticleScriptureRefsFromMarkdown(markdown, findZhArticleScriptureRefsInText);
}
