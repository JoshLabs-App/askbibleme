import { askbibleReadPath } from "@/lib/bible/parse-askbible-read-link";
import { protectMarkdownChunks } from "@/lib/explore/article-scripture-ref-core";
import {
  parseFirstVerseFromSpec,
  parseZhArticleScriptureRefMatch,
  ZH_ARTICLE_SCRIPTURE_REF_RE,
} from "@/lib/explore/article-scripture-ref-zh";

/** Turn inline Chinese scripture refs into markdown links to read chapter pages. */
export function linkifyExploreArticleScriptureRefs(markdown: string): string {
  if (!markdown.trim()) return markdown;
  const { text, restore } = protectMarkdownChunks(markdown);
  const linked = text.replace(
    ZH_ARTICLE_SCRIPTURE_REF_RE,
    (
      full,
      guillemetBook: string | undefined,
      plainBook: string | undefined,
      chapterNum: string | undefined,
      verseSpec: string | undefined,
      chapterOnly: string | undefined,
    ) => {
      const parsed = parseZhArticleScriptureRefMatch(full, guillemetBook, plainBook, chapterNum, verseSpec, chapterOnly);
      if (!parsed) return full;
      const verse = verseSpec ? parseFirstVerseFromSpec(verseSpec) : undefined;
      return `[${full}](${askbibleReadPath({ bookId: parsed.bookId, chapter: parsed.chapter, verse })})`;
    },
  );
  return restore(linked);
}
