import {
  articleScriptureRefFromMatch,
  collectArticleScriptureRefsFromMarkdown,
  EN_ARTICLE_BOOK_TOKEN_TO_ID,
  EN_ARTICLE_SCRIPTURE_REF_RE,
  uniqueScriptureRefs,
} from "@/lib/explore/article-scripture-ref-core";
import type { FigureScriptureRef } from "@/lib/figures/types";

export function findEnArticleScriptureRefsInText(text: string): FigureScriptureRef[] {
  const refs: FigureScriptureRef[] = [];
  for (const match of text.matchAll(EN_ARTICLE_SCRIPTURE_REF_RE)) {
    const parsed = articleScriptureRefFromMatch(EN_ARTICLE_BOOK_TOKEN_TO_ID, match[1], match[2], match[3], match[4]);
    if (parsed) refs.push(parsed);
  }
  return uniqueScriptureRefs(refs);
}

export function collectEnArticleScriptureRefsFromMarkdown(markdown: string): FigureScriptureRef[] {
  return collectArticleScriptureRefsFromMarkdown(markdown, findEnArticleScriptureRefsInText);
}
