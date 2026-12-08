"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ReadChapterCompletionSection } from "@/components/bible/ReadChapterCompletionSection";
import { ReadChapterCompanionModules } from "@/components/bible/ReadChapterCompanionModules";
import { ReadChapterEndNav } from "@/components/bible/ReadChapterEndNav";
import { ReadChapterLastPositionSync } from "@/components/bible/ReadChapterLastPositionSync";
import { ReadChapterPlanFlowSync } from "@/components/bible/ReadChapterPlanFlowSync";
import { ReadChapterPostReadingEditions } from "@/components/bible/ReadChapterPostReadingEditions";
import { ReadChapterTodayPlanBlock } from "@/components/bible/ReadChapterTodayPlanBlock";
import { ReadChapterTopActions } from "@/components/bible/ReadChapterTopActions";
import { ReadChapterVersesClient } from "@/components/bible/ReadChapterVersesClient";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { ReadWideCatalogSidebar } from "@/components/bible/ReadWideCatalogSidebar";
import { ReadWideEndCards } from "@/components/bible/ReadWideEndCards";
import { ReadWideHeader } from "@/components/bible/ReadWideHeader";
import { ReadWideInspectorSidebar } from "@/components/bible/ReadWideInspectorSidebar";
import { useReadWideShell } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ScriptureChrome } from "@/components/scripture/ScriptureChrome";
import { ShellTemplateChromeLayout } from "@/components/shell/ShellTemplateChromeLayout";
import { useReadChapterHref } from "@/hooks/useReadChapterHref";
import { parseScriptureVerseParam } from "@/lib/bible/parse-scripture-verse-param";
import { resolveReadChapterNeighbors } from "@/lib/bible/read-chapter-neighbors";
import { getScriptureBookDisplayName } from "@/lib/bible/scripture-book-display-name";
import { parseScriptureSearchQueryParam } from "@/lib/bible/scripture-search";
import type { ScriptureVerseXrefs } from "@/lib/bible/scripture-xref-types";
import { PRAYER_SHELL_FILL_LIGHT } from "@/lib/prayer/prayer-shell-fill";
import {
  formatReadChapterFallbackNotice,
  formatReadChapterTitleChapterSuffix,
} from "@/lib/read/read-chapter-format";
import {
  loadReadChapterClient,
  loadReadChapterXrefsClient,
  peekReadChapterClientSync,
  type ReadChapterClientData,
} from "@/lib/read/read-chapter-client";
import { resolveReadChapterPrimaryTranslationId } from "@/lib/read/read-bible-translation-prefs";
import { sitePageTitle } from "@/lib/site-metadata-defaults";

type Props = {
  bookId: string;
  chapter: number;
};

type LoadState =
  | { status: "loading" }
  | { status: "missing"; key: string }
  | { status: "ready"; key: string; data: ReadChapterClientData };

function EdgeChevronLeft() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M15 5 8.5 12 15 19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EdgeChevronRight() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M9 5 15.5 12 9 19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

/**
 * 读经章页主体（浏览器端）。
 *
 * 页面外壳是静态的：服务端不再读 cookie / searchParams / 文件，所以章页可被 CDN 缓存。
 * 语言、主译本、对照译本取自客户端的译本设置（localStorage / cookie），
 * 经文与交叉引用取按卷静态 JSON；`?verse=` `?q=` 也在这里读。
 * 讲解版 / 发现版本来就是用户点开后才取静态 published JSON，不在首屏取。
 */
function ReadChapterPageBody({ bookId, chapter }: Props) {
  const { locale } = useLocale();
  const router = useRouter();
  const chapterHref = useReadChapterHref();
  const searchParams = useSearchParams();
  const { translation, translationCatalog, translationCatalogReady } = useReadBibleTranslationSettings();
  const {
    isWideChapter,
    setChapterScrolled,
    toggleLeftCatalog,
    toggleStudyInspector,
    openPanel,
    closeAllWideDrawers,
  } = useReadWideShell();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [xrefState, setXrefState] = useState<{
    key: string;
    data: ScriptureVerseXrefs[] | null;
  } | null>(null);
  const wideMainScrollRef = useRef<HTMLDivElement>(null);

  const index = useMemo(
    () => ({ translations: translationCatalog, defaultTranslationId: null }),
    [translationCatalog],
  );
  const ready = translationCatalogReady && translation !== null;
  const primaryTranslationId = useMemo(
    () => (ready && translation ? resolveReadChapterPrimaryTranslationId(translation, index, locale) : null),
    [ready, translation, index, locale],
  );
  const contrastKey = translation?.contrastTranslationIds.join(",") ?? "";
  const loadKey = `${primaryTranslationId ?? ""}|${contrastKey}|${bookId}|${chapter}|${locale}`;
  const xrefKey = `${bookId}|${chapter}`;

  const syncHit = useMemo(() => {
    if (!primaryTranslationId) return null;
    const data = peekReadChapterClientSync({
      index,
      primaryTranslationId,
      contrastTranslationIds: contrastKey ? contrastKey.split(",") : [],
      bookId,
      chapter,
    });
    return data ? { status: "ready" as const, key: loadKey, data } : null;
  }, [primaryTranslationId, contrastKey, index, bookId, chapter, loadKey]);

  useEffect(() => {
    if (!primaryTranslationId || syncHit) return;
    let cancelled = false;
    void (async () => {
      const data = await loadReadChapterClient({
        index,
        primaryTranslationId,
        contrastTranslationIds: contrastKey ? contrastKey.split(",") : [],
        bookId,
        chapter,
        locale,
      });
      if (cancelled) return;
      setState(data ? { status: "ready", key: loadKey, data } : { status: "missing", key: loadKey });
    })();
    return () => {
      cancelled = true;
    };
  }, [primaryTranslationId, contrastKey, index, bookId, chapter, locale, loadKey, syncHit]);

  /** 交叉引用是辅助内容，不能让慢响应阻塞经文正文。 */
  useEffect(() => {
    let cancelled = false;
    void loadReadChapterXrefsClient(bookId, chapter).then((data) => {
      if (!cancelled) setXrefState({ key: xrefKey, data });
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, xrefKey]);

  const displayBookName = getScriptureBookDisplayName(bookId, locale);

  useEffect(() => {
    document.title = sitePageTitle(`${displayBookName} ${chapter}`);
  }, [displayBookName, chapter]);

  const initialFocusVerse = parseScriptureVerseParam(searchParams.get("verse") ?? undefined);
  const initialSearchQuery = parseScriptureSearchQueryParam(searchParams.get("q") ?? undefined);
  const { prev, next } = resolveReadChapterNeighbors(bookId, chapter);

  /** 切章 / 切译本后，优先用同步缓存命中，否则旧数据不当作新章渲染。 */
  const loaded = syncHit ?? (state.status === "ready" && state.key === loadKey ? state : null);
  const missing = !loaded && state.status === "missing" && state.key === loadKey;
  const activeXrefs = xrefState?.key === xrefKey ? xrefState.data : null;

  useEffect(() => {
    if (!isWideChapter) return;
    const scroller = wideMainScrollRef.current;
    if (!scroller) return;
    scroller.scrollTop = 0;
    const sync = () => {
      setChapterScrolled(scroller.scrollTop > 52);
    };
    sync();
    scroller.addEventListener("scroll", sync, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", sync);
    };
  }, [isWideChapter, bookId, chapter, setChapterScrolled]);

  useEffect(() => {
    if (!isWideChapter) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPanel("search");
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "[") {
        e.preventDefault();
        toggleLeftCatalog();
      } else if (e.key === "]") {
        e.preventDefault();
        toggleStudyInspector();
      } else if (e.key === "/") {
        e.preventDefault();
        openPanel("search");
      } else if (e.key === "Escape") {
        closeAllWideDrawers();
      } else if (e.key === "ArrowLeft" && prev) {
        e.preventDefault();
        router.push(chapterHref(prev.bookId, prev.chapter));
      } else if (e.key === "ArrowRight" && next) {
        e.preventDefault();
        router.push(chapterHref(next.bookId, next.chapter));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isWideChapter,
    prev,
    next,
    router,
    chapterHref,
    toggleLeftCatalog,
    toggleStudyInspector,
    openPanel,
    closeAllWideDrawers,
  ]);

  const chapterHeaderAndScripture = (
    <>
      <header className="read-chapter-header">
        <h1 className="read-chapter-title">
          {displayBookName}{" "}
          <span className="read-chapter-title-chapter tabular-nums">
            {formatReadChapterTitleChapterSuffix(chapter, locale)}
          </span>
        </h1>
        {loaded?.data.fallbackFrom ? (
          <p className="read-chapter-fallback-notice" role="status">
            {formatReadChapterFallbackNotice(loaded.data.fallbackFrom, loaded.data.primary, locale)}
          </p>
        ) : null}
        {missing ? (
          <p className="read-chapter-fallback-notice" role="status">
            {locale === "en" ? "This chapter isn't available right now." : "暂时无法取得本章经文。"}
          </p>
        ) : null}
      </header>
      <div className="read-chapter-scripture" aria-busy={!loaded && !missing}>
        {!loaded && !missing ? (
          <p className="read-chapter-fallback-notice min-h-48" role="status">
            {locale === "en"
              ? "Loading this chapter…"
              : locale === "zh-TW"
                ? "正在載入本章經文…"
                : "正在载入本章经文…"}
          </p>
        ) : null}
        {loaded ? (
          <Suspense fallback={null}>
            <ReadChapterVersesClient
              translationId={loaded.data.primary.translationId}
              bookId={bookId}
              bookName={displayBookName}
              chapter={chapter}
              verses={loaded.data.primary.verses}
              segments={loaded.data.primary.segments ?? null}
              contrasts={loaded.data.contrasts.map((c) => ({
                translationId: c.translationId,
                verses: c.chapter.verses,
              }))}
              chapterXrefs={activeXrefs}
              initialFocusVerse={initialFocusVerse}
              initialSearchQuery={initialSearchQuery || null}
            />
          </Suspense>
        ) : null}
      </div>
    </>
  );

  if (isWideChapter) {
    const hasContrast = (loaded?.data.contrasts.length ?? 0) > 0;
    const prevLabel = prev
      ? `${getScriptureBookDisplayName(prev.bookId, locale)} ${formatReadChapterTitleChapterSuffix(prev.chapter, locale)}`
      : "";
    const nextLabel = next
      ? `${getScriptureBookDisplayName(next.bookId, locale)} ${formatReadChapterTitleChapterSuffix(next.chapter, locale)}`
      : "";

    return (
      <ShellTemplateChromeLayout
        contentClassName="gap-0"
        appShellBackground={PRAYER_SHELL_FILL_LIGHT}
        immersive
      >
        <div className="read-bible-parchment-shell read-bible-parchment-shell--wide-chapter flex-1 text-amber-950 dark:text-stone-50">
          <Suspense fallback={null}>
            <ReadChapterPlanFlowSync />
          </Suspense>
          <ReadChapterLastPositionSync bookId={bookId} chapter={chapter} bookName={displayBookName} />

          <ReadWideHeader
            bookId={bookId}
            bookName={displayBookName}
            chapter={chapter}
            onScrollTop={() => {
              wideMainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />

          <div className="read-wide-body">
            <ReadWideCatalogSidebar bookId={bookId} chapter={chapter} />

            <div className="read-wide-stage">
              {prev ? (
                <Link
                  href={chapterHref(prev.bookId, prev.chapter)}
                  className="read-wide-edge-nav read-wide-edge-nav--prev"
                  aria-label={prevLabel}
                  title={prevLabel}
                >
                  <EdgeChevronLeft />
                </Link>
              ) : null}
              {next ? (
                <Link
                  href={chapterHref(next.bookId, next.chapter)}
                  className="read-wide-edge-nav read-wide-edge-nav--next"
                  aria-label={nextLabel}
                  title={nextLabel}
                >
                  <EdgeChevronRight />
                </Link>
              ) : null}

              <div ref={wideMainScrollRef} className="read-bible-parchment-scroll read-wide-main">
                <article
                  className="read-wide-canvas read-bible-typography prayer-on-parchment"
                  data-contrast-active={hasContrast ? "1" : undefined}
                >
                  {chapterHeaderAndScripture}
                  <div className="read-chapter-ending">
                    <ReadChapterEndNav
                      bookId={bookId}
                      bookName={displayBookName}
                      chapter={chapter}
                      prev={prev}
                      next={next}
                    />
                    <ReadChapterCompletionSection bookId={bookId} chapter={chapter} />
                    <ReadWideEndCards />
                    <ReadChapterTodayPlanBlock bookId={bookId} chapter={chapter} />
                  </div>
                </article>
              </div>
            </div>

            <ReadWideInspectorSidebar
              bookId={bookId}
              bookName={displayBookName}
              chapter={chapter}
              translationId={loaded?.data.primary.translationId ?? primaryTranslationId ?? "cuv"}
              chapterXrefs={activeXrefs}
            />
          </div>
        </div>
      </ShellTemplateChromeLayout>
    );
  }

  return (
    <ScriptureChrome parchmentColumnClassName="read-bible-parchment-column--read-chapter">
      <ReadChapterTopActions />
      <Suspense fallback={null}>
        <ReadChapterPlanFlowSync />
      </Suspense>
      <ReadChapterLastPositionSync bookId={bookId} chapter={chapter} bookName={displayBookName} />
      <article className="read-chapter-article">
        <div className="read-chapter-spread">
          <div className="read-chapter-open-book">
            <div className="read-chapter-spread-scripture read-chapter-open-book-page read-chapter-open-book-page--left">
              {chapterHeaderAndScripture}
              <div className="read-chapter-ending">
                <ReadChapterEndNav
                  bookId={bookId}
                  bookName={displayBookName}
                  chapter={chapter}
                  prev={prev}
                  next={next}
                />
                <ReadChapterCompletionSection bookId={bookId} chapter={chapter} />
                <ReadChapterCompanionModules bookId={bookId} chapter={chapter} />
              </div>
            </div>
            <div className="read-chapter-open-book-spine" aria-hidden="true" />
            <aside className="read-chapter-spread-editions read-chapter-open-book-page read-chapter-open-book-page--right">
              <ReadChapterPostReadingEditions
                bookId={bookId}
                chapter={chapter}
                prevChapterHref={prev ? `/read/${prev.bookId}/${prev.chapter}` : null}
                nextChapterHref={next ? `/read/${next.bookId}/${next.chapter}` : null}
              />
            </aside>
          </div>
        </div>
        <div className="read-chapter-spread-after read-chapter-spread-after--web-extras">
          <ReadChapterTodayPlanBlock bookId={bookId} chapter={chapter} />
        </div>
      </article>
    </ScriptureChrome>
  );
}

/** `useSearchParams` 要求外面有 Suspense 边界，否则整页退成客户端渲染。 */
export function ReadChapterPageClient(props: Props) {
  return (
    <Suspense fallback={null}>
      <ReadChapterPageBody {...props} />
    </Suspense>
  );
}
