"use client";

import { ReadChapterCompanionModules } from "@/components/bible/ReadChapterCompanionModules";
import { ReadChapterXrefContent } from "@/components/bible/ReadChapterVerseXrefSheet";
import { ReadFavoritesClient } from "@/components/bible/ReadFavoritesClient";
import { ReadScriptureSearchClient } from "@/components/bible/ReadScriptureSearchClient";
import { useReadWideShell } from "@/components/bible/ReadWideQuickPanels";
import { ReadWideSidebarResizer } from "@/components/bible/ReadWideSidebarResizer";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { ScriptureVerseXrefs } from "@/lib/bible/scripture-xref-types";

type Props = {
  bookId: string;
  bookName: string;
  chapter: number;
  translationId: string;
  chapterXrefs: ScriptureVerseXrefs[] | null;
};

function IconClose() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconBackSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M14.5 6 8.5 12l6 6" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ReadWideInspectorSidebar({
  bookId,
  bookName,
  chapter,
  translationId,
  chapterXrefs,
}: Props) {
  const { t, locale } = useLocale();
  const {
    rightPanel,
    xrefVerse,
    openRightPanel,
    closeRightPanel,
  } = useReadWideShell();

  if (!rightPanel) return null;

  const companionTitle =
    locale === "en" ? "Companion" : locale === "zh-TW" ? "伴讀" : "伴读";

  const panelTitle =
    rightPanel === "companion"
      ? companionTitle
      : rightPanel === "xref"
        ? t("pages.read.verseXrefSheetTitle", {
            bookName,
            chapter: String(chapter),
            verse: String(xrefVerse ?? 1),
          })
        : rightPanel === "search"
          ? t("pages.read.scriptureSearchTitle")
          : t("pages.read.favoritesTitle");

  const activeXrefBundle =
    rightPanel === "xref" && xrefVerse != null
      ? chapterXrefs?.find((x) => x.verse === xrefVerse) ?? null
      : null;

  const backToCompanionLabel =
    locale === "en" ? "Back to companion" : locale === "zh-TW" ? "返回伴讀" : "返回伴读";

  return (
    <>
      <div
        className="read-wide-sidebar-backdrop read-wide-sidebar-backdrop--right"
        aria-hidden="true"
        onClick={closeRightPanel}
      />
      <aside
        id="read-wide-inspector-sidebar"
        className="read-wide-sidebar read-wide-sidebar--right"
        aria-label={panelTitle}
      >
        <ReadWideSidebarResizer
          label={
            locale === "en"
              ? "Drag to resize the companion column"
              : locale === "zh-TW"
                ? "左右拖動調整伴讀欄寬度"
                : "左右拖动调整伴读栏宽度"
          }
        />
        <header className="read-wide-sidebar-header">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {rightPanel !== "companion" ? (
              <button
                type="button"
                className="read-wide-inspector-back"
                aria-label={backToCompanionLabel}
                onClick={() => openRightPanel("companion")}
              >
                <IconBackSmall />
              </button>
            ) : null}
            <h2 className="read-wide-sidebar-title truncate">{panelTitle}</h2>
          </div>

          <button
            type="button"
            className="read-wide-sidebar-close"
            aria-label={t("pages.read.chapterJumpClose")}
            onClick={closeRightPanel}
          >
            <IconClose />
          </button>
        </header>

        <div className="read-wide-sidebar-scroll read-wide-inspector-scroll">
          {rightPanel === "companion" ? (
            <ReadChapterCompanionModules bookId={bookId} chapter={chapter} mode="sidebar" />
          ) : null}

          {rightPanel === "xref" ? (
            <div className="read-wide-inspector-xref">
              <ReadChapterXrefContent
                translationId={translationId}
                bundle={activeXrefBundle}
              />
            </div>
          ) : null}

          {rightPanel === "search" ? (
            <ReadScriptureSearchClient routeChapterRef={{ bookId, chapter }} />
          ) : null}

          {rightPanel === "favorites" ? <ReadFavoritesClient /> : null}
        </div>
      </aside>
    </>
  );
}
