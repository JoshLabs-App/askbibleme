"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ScriptureSearchHighlightedText } from "@/components/bible/ScriptureSearchHighlightedText";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { getScriptureBookDisplayName } from "@/lib/bible/scripture-book-display-name";
import { parseScriptureReference } from "@/lib/bible/scripture-reference-parser";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import {
  SCRIPTURE_SEARCH_MIN_LEN,
  type ScriptureSearchChapterRef,
  type ScriptureSearchHit,
  type ScriptureSearchScope,
} from "@/lib/bible/scripture-search";
import { readLastReadPosition } from "@/lib/read/read-last-position";
import {
  getScriptureSearchScope,
  writeScriptureSearchScope,
} from "@/lib/read/scripture-search-scope-prefs";
import {
  pushScriptureRecentSearch,
  readScriptureRecentSearches,
} from "@/lib/read/scripture-recent-searches";
import { resolveReadChapterPrimaryTranslationId } from "@/lib/read/read-bible-translation-prefs";
import { searchScriptureVersesWeb } from "@/lib/read/search-scripture-verses-web";

const SCOPE_OPTIONS: { key: ScriptureSearchScope; labelKey: string }[] = [
  { key: "all", labelKey: "pages.read.scriptureSearchScopeAll" },
  { key: "old", labelKey: "pages.read.scriptureSearchScopeOld" },
  { key: "new", labelKey: "pages.read.scriptureSearchScopeNew" },
  { key: "chapter", labelKey: "pages.read.scriptureSearchScopeChapter" },
];

function parseChapterRefFromParams(
  bookIdRaw: string | null,
  chapterRaw: string | null,
): ScriptureSearchChapterRef | null {
  const bookId = String(bookIdRaw ?? "").trim();
  const chapter = Number(chapterRaw);
  if (!bookId || !Number.isInteger(chapter) || chapter < 1) return null;
  return { bookId, chapter };
}

type Props = {
  /** 宽屏章页内嵌搜索：无 URL 查询时注入当前章。 */
  routeChapterRef?: ScriptureSearchChapterRef | null;
};

export function ReadScriptureSearchClient({ routeChapterRef: routeChapterRefProp = null }: Props = {}) {
  const { t, locale } = useLocale();
  const searchParams = useSearchParams();
  const routeChapterRefFromUrl = useMemo(
    () => parseChapterRefFromParams(searchParams.get("bookId"), searchParams.get("chapter")),
    [searchParams],
  );
  const routeChapterRef = routeChapterRefFromUrl ?? routeChapterRefProp ?? null;
  const { translation, translationCatalog, translationCatalogReady } = useReadBibleTranslationSettings();
  const searchTranslationId = useMemo(() => {
    if (!translationCatalogReady || translationCatalog.length === 0) {
      return translation.primaryTranslationId;
    }
    return resolveReadChapterPrimaryTranslationId(
      translation,
      {
        translations: translationCatalog,
        defaultTranslationId: translationCatalog[0]?.id ?? translation.primaryTranslationId,
      },
      locale,
    );
  }, [locale, translation, translationCatalog, translationCatalogReady]);
  const [scope, setScopeState] = useState<ScriptureSearchScope>(() => getScriptureSearchScope());
  const [chapterRef, setChapterRef] = useState<ScriptureSearchChapterRef | null>(routeChapterRef);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ScriptureSearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const setScope = useCallback((next: ScriptureSearchScope) => {
    setScopeState(next);
    writeScriptureSearchScope(next);
  }, []);

  const pushRecentSearch = useCallback((raw: string) => {
    const record = pushScriptureRecentSearch(raw);
    setRecentSearches(record.terms);
  }, []);

  useEffect(() => {
    setRecentSearches(readScriptureRecentSearches().terms);
  }, []);


  useEffect(() => {
    if (routeChapterRef) {
      setChapterRef(routeChapterRef);
      return;
    }
    const pos = readLastReadPosition();
    if (pos) {
      setChapterRef((prev) => prev ?? { bookId: pos.bookId, chapter: pos.chapter });
    }
  }, [routeChapterRef]);

  const runSearch = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (!q) {
        setResults([]);
        setSearched(false);
        setError(null);
        return;
      }
      if (q.length < SCRIPTURE_SEARCH_MIN_LEN) return;
      if (scope === "chapter" && !chapterRef) {
        setResults([]);
        setSearched(true);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        /**
         * 在浏览器里搜按卷静态文件，不再打 /api/read/scripture-search——那条路要服务端
         * 把整个 5-6MB sqlite 读进内存做全表 LIKE，是网站运行时对 sqlite 的最后一处依赖。
         * 卷文件有 CDN 缓存，首次之后纯内存匹配，通常比走服务端更快。
         */
        const found = await searchScriptureVersesWeb(
          searchTranslationId,
          q,
          scope,
          scope === "chapter" ? chapterRef : null,
        );
        setResults(found.hits);
        setTotal(found.total);
        setSearched(true);
        // 不在这里记最近搜索：边输边搜会把每个半截词都存下来（Josh 2026-09-26）。点进经文才记
      } catch (e) {
        setResults([]);
        setSearched(true);
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [chapterRef, searchTranslationId, pushRecentSearch, scope, t],
  );

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearched(false);
      setError(null);
      return;
    }
    const timer = setTimeout(() => {
      void runSearch(q);
    }, 320);
    return () => clearTimeout(timer);
  }, [query, scope, chapterRef, runSearch]);

  const parsedRef = useMemo(() => parseScriptureReference(query), [query]);

  const hint =
    !parsedRef && query.trim().length > 0 && query.trim().length < SCRIPTURE_SEARCH_MIN_LEN
      ? t("pages.read.scriptureSearchMinHint")
      : scope === "chapter" && !chapterRef
        ? t("pages.read.scriptureSearchNoChapterHint")
        : null;

  const placeholderText =
    locale === "en"
      ? "Search verses, or jump e.g. John 3:16…"
      : locale === "zh-TW"
        ? toZhTwText("搜索经文，或输入如 约 3:16 直达…")
        : "搜索经文，或输入如 约 3:16 直达…";

  return (
    <div className="read-scripture-search">
      <h1 className="read-scripture-search-title">{t("pages.read.scriptureSearchTitle")}</h1>
      <p className="read-scripture-search-lead">{t("pages.read.scriptureSearchLead")}</p>

      <label className="read-scripture-search-field relative">
        <span className="sr-only">{placeholderText}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholderText}
          className="read-scripture-search-input pr-9"
          autoComplete="off"
          spellCheck={false}
        />
        {query ? (
          <button
            type="button"
            aria-label={locale === "en" ? "Clear search" : "清除输入"}
            onClick={() => setQuery("")}
            className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-black/10 text-xs text-ab-umber-500 dark:bg-white/10 dark:text-[var(--ab-c-cream-200)]"
          >
            ×
          </button>
        ) : null}
      </label>

      {parsedRef ? (
        <Link
          href={`/read/${encodeURIComponent(parsedRef.book.bookId)}/${parsedRef.chapter}${
            parsedRef.verse != null ? `?verse=${parsedRef.verse}` : ""
          }`}
          onClick={() => pushRecentSearch(query)}
          className="mb-3 mt-2 flex items-center justify-between gap-3 rounded-2xl border border-ab-amber-600/40 bg-ab-paper-50 px-4 py-3 no-underline shadow-sm transition hover:border-ab-amber-600/70 dark:border-ab-amber-300/40 dark:bg-ab-bark-850"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-wider text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">
              {locale === "en"
                ? "DIRECT SCRIPTURE JUMP"
                : locale === "zh-TW"
                  ? toZhTwText("书卷章节直达")
                  : "书卷章节直达"}
            </div>
            <div className="mt-0.5 font-serif text-[16px] font-bold text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-cream-200)]">
              {getScriptureBookDisplayName(parsedRef.book.bookId, locale)} {parsedRef.chapter}
              {parsedRef.verse != null ? `:${parsedRef.verse}` : ""}
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--ab-c-amber-800)] px-3 py-1 text-[12px] font-semibold text-ab-paper-50 dark:bg-[var(--ab-c-amber-300)] dark:text-ab-ink-900">
            {locale === "en" ? "Open ›" : "直达 ›"}
          </span>
        </Link>
      ) : null}

      <div className="read-scripture-search-scope" role="tablist" aria-label={t("pages.read.scriptureSearchScopeAria")}>
        {SCOPE_OPTIONS.map((opt) => {
          const active = scope === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? "read-scripture-search-scope-btn is-active" : "read-scripture-search-scope-btn"}
              onClick={() => setScope(opt.key)}
            >
              {t(opt.labelKey)}
            </button>
          );
        })}
      </div>

      {recentSearches.length > 0 ? (
        <section className="read-scripture-search-recent" aria-label={t("pages.read.scriptureSearchRecentAria")}>
          <p className="read-scripture-search-recent-title">{t("pages.read.scriptureSearchRecentTitle")}</p>
          <div className="read-scripture-search-recent-list">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                className="read-scripture-search-recent-chip"
                onClick={() => {
                  setQuery(term);
                  void runSearch(term);
                }}
              >
                {term}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {hint ? <p className="read-scripture-search-hint">{hint}</p> : null}
      {loading ? <p className="read-scripture-search-status">{t("pages.read.scriptureSearchLoading")}</p> : null}
      {error ? <p className="read-scripture-search-error">{error}</p> : null}
      {!loading && searched && results.length === 0 && !error ? (
        <p className="read-scripture-search-empty">{t("pages.read.scriptureSearchEmpty")}</p>
      ) : null}

      {!loading && results.length > 0 ? (
        <p className="read-scripture-search-count">
          {t("pages.read.scriptureSearchCount", { count: String(total) })}
          {total > results.length ? (
            <>
              <br />
              {t("pages.read.scriptureSearchTruncated", { limit: String(results.length) })}
            </>
          ) : null}
        </p>
      ) : null}

      <ul className="read-scripture-search-results">
        {results.map((hit) => (
          <li key={`${hit.bookId}:${hit.chapter}:${hit.verse}`}>
            <Link
              href={`/read/${encodeURIComponent(hit.bookId)}/${hit.chapter}?verse=${hit.verse}${
                query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""
              }`}
              className="read-scripture-search-hit"
              onClick={() => pushRecentSearch(query)}
            >
              <span className="read-scripture-search-hit-ref">
                {hit.bookName} {hit.chapter}:{hit.verse}
              </span>
              <span className="read-scripture-search-hit-text">
                <ScriptureSearchHighlightedText text={hit.text} query={query} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
