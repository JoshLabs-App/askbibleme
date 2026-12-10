"use client";

import { useEffect, useMemo, useState } from "react";
import { BibleCatalogReadOutline } from "@/components/bible/BibleCatalogReadOutline";
import { ReadBibleHomeVerseRotator } from "@/components/bible/ReadBibleHomeVerseRotator";
import { ReadTopRightActions } from "@/components/bible/ReadTopRightActions";
import { BibleStoryPanoramaSection } from "@/components/panorama/BibleStoryPanoramaSection";
import { useLocale } from "@/components/i18n/LocaleProvider";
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
      {/* 顶栏：目录/全景切换；第二行：搜索 · 继续 · 译本胶囊 · 书签（JOSHUA 2026-12-09「上面的部分太多了，能够压缩」：去掉大标题，三行并两行） */}
      <header className="mb-2.5 flex items-center">
        <div
          role="tablist"
          aria-label={pickCopy("切换圣经目录与救赎全景", "Switch Bible Catalog and Redemption Story", locale)}
          className="read-home-title-tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalog"}
            onClick={() => selectTab("catalog")}
            className="read-home-title-tab"
          >
            {pickCopy("圣经目录", "Catalog", locale)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "panorama"}
            onClick={() => selectTab("panorama")}
            className="read-home-title-tab"
          >
            {pickCopy("救赎全景", "Story", locale)}
          </button>
        </div>
        {/* 右上角与读经页同一组「搜索 · 书签 · Aa」（JOSHUA 2026-12-10） */}
        <div className="read-home-top-actions">
          <ReadTopRightActions />
        </div>
      </header>
      {/* 大标题是上面的切换按钮；放在页头之后，位置等于大标题底边，上滑过大标题才出小标题；这个 h1 只给读屏和顶部小标题栏用（上滑后显示当前标签名，与今日同行一致） */}
      <h1
        className="ab-page-title h-0 overflow-hidden"
        data-compact-title={activeTab === "panorama" ? pickCopy("救赎全景", "Story", locale) : pickCopy("圣经目录", "Catalog", locale)}
      >
        {t("pages.read.title")}
      </h1>

      {/* 「继续阅读」条已去掉：底部播放坞常驻，显示并可直接播上次读到的那一章（JOSHUA 2026-12-10） */}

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
