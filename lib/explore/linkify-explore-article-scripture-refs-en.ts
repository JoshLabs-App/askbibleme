import { askbibleReadPath } from "../bible/parse-askbible-read-link";
import {
  articleScriptureRefFromMatch,
  EN_ARTICLE_BOOK_TOKEN_TO_ID,
  EN_ARTICLE_SCRIPTURE_REF_RE,
  parseFirstVerseFromSpec,
  protectMarkdownChunks,
} from "./article-scripture-ref-core";

/** Turn inline English scripture refs into markdown links to read chapter pages. */
export function linkifyExploreArticleScriptureRefsEn(markdown: string): string {
  if (!markdown.trim()) return markdown;
  const { text, restore } = protectMarkdownChunks(markdown);
  const linked = text.replace(
    EN_ARTICLE_SCRIPTURE_REF_RE,
    (full, bookName: string, chapterNum: string | undefined, verseSpec: string | undefined, chapterOnly: string | undefined) => {
      const parsed = articleScriptureRefFromMatch(EN_ARTICLE_BOOK_TOKEN_TO_ID, bookName, chapterNum, verseSpec, chapterOnly);
      if (!parsed) return full;
      const verse = verseSpec ? parseFirstVerseFromSpec(verseSpec) : undefined;
      return `[${full}](${askbibleReadPath({ bookId: parsed.bookId, chapter: parsed.chapter, verse })})`;
    },
  );
  return restore(linked);
}
