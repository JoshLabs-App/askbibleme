"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BibleCatalogReadOutline } from "@/components/bible/BibleCatalogReadOutline";
import { ReadBibleHomeVerseRotator } from "@/components/bible/ReadBibleHomeVerseRotator";
import { ReadBibleTypographySettingsControl } from "@/components/bible/ReadBibleTypographySettingsControl";
import { useReadWideQuickPanels } from "@/components/bible/ReadWideQuickPanels";
import { BibleStoryPanoramaSection } from "@/components/panorama/BibleStoryPanoramaSection";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { useTodayReadingPlan } from "@/hooks/useTodayReadingPlan";
import { useReadHomeScripturePlaybackReady } from "@/hooks/useReadHomeScripturePlaybackReady";
import { useReadBibleTranslationSettings } from "@/components/bible/ReadBibleTypographyProvider";
import { getScriptureCanonCatalogSectionsClient } from "@/lib/bible/scripture-canon-catalog-client";
import type { ReadingPlanRegistryEntry } from "@/lib/bible/reading-plans/types";
import type { AppLocale } from "@/lib/i18n/config";
import { toZhTwText } from "@/lib/i18n/zh-tw-text";
import type { ReadHomeVerseItem } from "@/lib/read/read-home-verse-rotation";
import { readLastReadPosition, type ReadLastPosition } from "@/lib/read/read-last-position";

type Props = {
  readingPlanRegistry: ReadingPlanRegistryEntry[];
  homeVerses: ReadHomeVerseItem[];
};

function pickCopy(zh: string, en: string, locale: AppLocale): string {
  if (locale === "en") return en;
  if (locale === "zh-TW") return toZhTwText(zh);
  return zh;
}

const READ_HOME_TAB_STORAGE_KEY = "askbible-read-home-tab-v1";

/** `/read` 圣经主页 — 零遮挡顶栏 + 「目录 / 全景」2 标签页切换 + 直达搜索框 + 继续阅读书签条。 */
export function ReadBibleHomeClient({ readingPlanRegistry, homeVerses }: Props) {
  const { locale, t } = useLocale();
  const { isWideScreen, openPanel } = useReadWideQuickPanels();
  const catalogSections = useMemo(
    () => getScriptureCanonCatalogSectionsClient(locale),
    [locale],
  );
  const plan = useTodayReadingPlan(readingPlanRegistry);
  const { translation } = useReadBibleTranslationSettings();
  useReadHomeScripturePlaybackReady({
    payload: plan.payload,
    defaultTranslationId: translation.primaryTranslationId,
  });
  const [lastRead, setLastRead] = useState<ReadLastPosition | null>(null);
  const [activeTab, setActiveTab] = useState<"catalog" | "panorama">("catalog");

  useEffect(() => {
    setLastRead(readLastReadPosition());
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qTab = sp.get("tab");
      if (qTab === "panorama" || qTab === "story") {
        setActiveTab("panorama");
        window.sessionStorage.setItem(READ_HOME_TAB_STORAGE_KEY, "panorama");
        return;
      }
      if (qTab === "catalog") {
        setActiveTab("catalog");
        window.sessionStorage.setItem(READ_HOME_TAB_STORAGE_KEY, "catalog");
        return;
      }
      const saved = window.sessionStorage.getItem(READ_HOME_TAB_STORAGE_KEY);
      if (saved === "panorama") {
        setActiveTab("panorama");
      }
    }
  }, []);

  const selectTab = (tab: "catalog" | "panorama") => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(READ_HOME_TAB_STORAGE_KEY, tab);
    }
  };

  const hasCatalog = catalogSections.length > 0;

  return (
    <div className="read-bible-home-root relative mx-auto flex w-full max-w-[460px] shrink-0 flex-col">
      {/* 顶栏一行：目录/全景切换 + 译本胶囊 + 书签（JOSHUA 2026-12-09「上面的部分太多了，能够压缩」：去掉大标题，三行并两行） */}
      <header className="mb-2 flex items-center justify-between gap-2">
        <h1 className="sr-only">{t("pages.read.title")}</h1>
        <div
          role="tablist"
          aria-label={pickCopy("切换圣经目录与救赎全景", "Switch Bible Catalog and Redemption Story", locale)}
          className="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-full border border-[var(--ab-c-tan-200)] bg-ab-paper-50/75 p-[3px] dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.75]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalog"}
            onClick={() => selectTab("catalog")}
            className={[
              "flex h-[32px] items-center justify-center rounded-full border-0 text-[13.5px] font-semibold transition",
              activeTab === "catalog"
                ? "bg-[var(--ab-c-amber-800)] text-[var(--ab-c-paper-50)] shadow-sm"
                : "bg-transparent text-[var(--ab-c-umber-500)] hover:text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-sand-500)] dark:hover:text-[var(--ab-c-cream-100)]",
            ].join(" ")}
          >
            {pickCopy("圣经目录", "Catalog", locale)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "panorama"}
            onClick={() => selectTab("panorama")}
            className={[
              "flex h-[32px] items-center justify-center rounded-full border-0 text-[13.5px] font-semibold transition",
              activeTab === "panorama"
                ? "bg-[var(--ab-c-amber-800)] text-[var(--ab-c-paper-50)] shadow-sm"
                : "bg-transparent text-[var(--ab-c-umber-500)] hover:text-[var(--ab-c-bark-800)] dark:text-[var(--ab-c-sand-500)] dark:hover:text-[var(--ab-c-cream-100)]",
            ].join(" ")}
          >
            {pickCopy("救赎全景", "Story", locale)}
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ReadBibleTypographySettingsControl triggerVariant="translationPill" />
          {isWideScreen ? (
            <button
              type="button"
              aria-label={t("pages.read.chapterChromeFavorites")}
              onClick={() => openPanel("favorites")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.92] text-ab-bark-700 shadow-sm transition hover:bg-[var(--ab-c-cream-200)] dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.92] dark:text-[var(--ab-c-cream-200)]"
            >
              <ShellMaterialIcon name="bookmark-border" size={19} color="currentColor" />
            </button>
          ) : (
            <Link
              href="/read/favorites"
              aria-label={t("pages.read.chapterChromeFavorites")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.92] text-ab-bark-700 no-underline shadow-sm transition hover:bg-[var(--ab-c-cream-200)] dark:border-[var(--ab-c-bark-700)] dark:bg-ab-bark-800/[0.92] dark:text-[var(--ab-c-cream-200)]"
            >
              <ShellMaterialIcon name="bookmark-border" size={19} color="currentColor" />
            </Link>
          )}
        </div>
      </header>

      {/* 搜索与继续阅读：放在页头下、标签条上方，随页面滚动（JOSHUA 2026-12-09「这2个还是放在上面」） */}
      <div className="read-home-search-float">
        <div className={lastRead ? "read-home-search-half" : "read-home-search-half read-home-search-half--full"}>
          {isWideScreen ? (
            <button
              type="button"
              onClick={() => openPanel("search")}
              aria-label={pickCopy("搜索经文，或输入如 约 3:16 直达", "Search verses or jump e.g. John 3:16", locale)}
              className={[
                "flex h-[40px] items-center justify-center rounded-full border border-[rgb(var(--ab-c-umber-500-rgb)/0.24)] bg-[var(--ab-c-cream-200)] text-[var(--ab-c-bark-800)] shadow-sm transition hover:opacity-95 active:scale-[0.97]",
                lastRead ? "w-[40px]" : "w-full gap-2.5 px-4 text-left text-[13.5px] font-medium",
              ].join(" ")}
            >
              <ShellMaterialIcon name="search" size={20} color="currentColor" />
              {!lastRead ? (
                <span className="truncate">{pickCopy("搜索经文", "Search", locale)}</span>
              ) : null}
            </button>
          ) : (
            <Link
              href="/read/search"
              aria-label={pickCopy("搜索经文，或输入如 约 3:16 直达", "Search verses or jump e.g. John 3:16", locale)}
              className={[
                "flex h-[40px] items-center justify-center rounded-full border border-[rgb(var(--ab-c-umber-500-rgb)/0.24)] bg-[var(--ab-c-cream-200)] text-[var(--ab-c-bark-800)] no-underline shadow-sm transition hover:opacity-95 active:scale-[0.97]",
                lastRead ? "w-[40px]" : "w-full gap-2.5 px-4 text-left text-[13.5px] font-medium",
              ].join(" ")}
            >
              <ShellMaterialIcon name="search" size={20} color="currentColor" />
              {!lastRead ? (
                <span className="truncate">{pickCopy("搜索经文", "Search", locale)}</span>
              ) : null}
            </Link>
          )}
        </div>
        {lastRead ? (
          <Link
            href={`/read/${encodeURIComponent(lastRead.bookId)}/${lastRead.chapter}`}
            className="read-home-continue-half flex h-[40px] min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-[rgb(var(--ab-c-umber-500-rgb)/0.24)] bg-[var(--ab-c-cream-200)] px-4 no-underline shadow-sm transition hover:opacity-95 active:scale-[0.98]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--ab-c-amber-800)]" aria-hidden />
              <span className="truncate text-[13.5px] font-semibold text-[var(--ab-c-bark-800)]">
                {locale === "en"
                  ? `Continue · ${lastRead.bookName} ${lastRead.chapter}`
                  : pickCopy(`继续 · ${lastRead.bookName} ${lastRead.chapter}`, "", locale)}
              </span>
            </div>
            <ShellMaterialIcon
              name="chevron-right"
              size={16}
              color="currentColor"
              className="shrink-0 text-[var(--ab-c-amber-800)]"
            />
          </Link>
        ) : null}
      </div>



      {activeTab === "panorama" ? (
        <BibleStoryPanoramaSection />
      ) : (
        <>
          <section className="read-bible-read-home-catalog mt-1 w-full min-w-0 shrink-0">
            <div className="read-bible-read-home-catalog-scroll w-full">
              {hasCatalog ? (
                <div className="bible-catalog-page--read bible-catalog-on-parchment min-h-0 w-full">
                  <BibleCatalogReadOutline
                    sections={catalogSections}
                    homeMode
                    activeBookId={lastRead?.bookId}
                  />
                </div>
              ) : (
                <p className="mt-3 text-center text-[14px] leading-relaxed text-amber-900/62 dark:text-stone-400">
                  {t("pages.read.catalogOutlineCta")}
                </p>
              )}
            </div>
          </section>

          <ReadBibleHomeVerseRotator verses={homeVerses} />
        </>
      )}
    </div>
  );
}
