"use client";

import { ReadChapterCompanionModules } from "@/components/bible/ReadChapterCompanionModules";
import { ReadChapterInfoEditionBlock } from "@/components/bible/ReadChapterInfoEditionBlock";
import { ReadChapterXrefContent } from "@/components/bible/ReadChapterVerseXrefSheet";
import { ReadFavoritesClient } from "@/components/bible/ReadFavoritesClient";
import { ReadScriptureSearchClient } from "@/components/bible/ReadScriptureSearchClient";
import {
  useReadWideShell,
  type ReadWideStudyTab,
} from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { ScriptureVerseXrefs } from "@/lib/bible/scripture-xref-types";

const INFO_EDITION_V1_EN_ROLE_ID = "info_edition_v1_en";
const INFO_EDITION_GUIDE_V2_EN_ROLE_ID = "role_guide_v2_en";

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
    lastStudyTab,
    xrefVerse,
    openRightPanel,
    closeRightPanel,
  } = useReadWideShell();

  if (!rightPanel) return null;

  const isStudyMode =
    rightPanel === "guide" || rightPanel === "info" || rightPanel === "companion";
  const effectiveInfoRoleId = locale === "en" ? INFO_EDITION_V1_EN_ROLE_ID : null;
  const effectiveGuideRoleId = locale === "en" ? INFO_EDITION_GUIDE_V2_EN_ROLE_ID : null;

  const studyTabs: { id: ReadWideStudyTab; label: string }[] = [
    {
      id: "guide",
      label: locale === "en" ? "Discover" : locale === "zh-TW" ? "發現" : "发现",
    },
    {
      id: "info",
      label: locale === "en" ? "Notes" : locale === "zh-TW" ? "講解" : "讲解",
    },
    {
      id: "companion",
      label: locale === "en" ? "Companion" : locale === "zh-TW" ? "伴讀" : "伴读",
    },
  ];

  const utilityTitle =
    rightPanel === "xref"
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

  const backToStudyLabel =
    locale === "en" ? "Back to study" : locale === "zh-TW" ? "返回伴讀" : "返回伴读";

  return (
    <>
      <div
        className="read-wide-sidebar-backdrop"
        aria-hidden="true"
        onClick={closeRightPanel}
      />
      <aside
        id="read-wide-inspector-sidebar"
        className="read-wide-sidebar read-wide-sidebar--right"
        aria-label={t("pages.read.postReadingEditionsAriaLabel")}
      >
        <header className="read-wide-sidebar-header">
          {isStudyMode ? (
            <div className="read-wide-seg read-wide-seg--inspector" role="tablist">
              {studyTabs.map((tab) => {
                const active = rightPanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={["read-wide-seg-btn", active ? "is-active" : ""].filter(Boolean).join(" ")}
                    onClick={() => openRightPanel(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                className="read-wide-inspector-back"
                aria-label={backToStudyLabel}
                onClick={() => openRightPanel(lastStudyTab)}
              >
                <IconBackSmall />
              </button>
              <h2 className="read-wide-sidebar-title truncate">{utilityTitle}</h2>
            </div>
          )}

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
          {rightPanel === "guide" ? (
            <div className="read-wide-inspector-edition-wrap">
              <ReadChapterInfoEditionBlock
                key={`wide-guide-${bookId}-${chapter}-${effectiveGuideRoleId ?? "default"}`}
                variant="guide"
                bookId={bookId}
                chapter={chapter}
                roleId={effectiveGuideRoleId}
                isActive
              />
            </div>
          ) : null}

          {rightPanel === "info" ? (
            <div className="read-wide-inspector-edition-wrap">
              <ReadChapterInfoEditionBlock
                key={`wide-info-${bookId}-${chapter}-${effectiveInfoRoleId ?? "default"}`}
                variant="info"
                bookId={bookId}
                chapter={chapter}
                roleId={effectiveInfoRoleId}
                isActive
              />
            </div>
          ) : null}

          {rightPanel === "companion" ? (
            <ReadChapterCompanionModules bookId={bookId} chapter={chapter} />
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
