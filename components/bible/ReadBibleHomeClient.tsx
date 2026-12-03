"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BibleCatalogReadOutline } from "@/components/bible/BibleCatalogReadOutline";
import { ReadBibleHomeVerseRotator } from "@/components/bible/ReadBibleHomeVerseRotator";
import { ReadBibleTypographySettingsControl } from "@/components/bible/ReadBibleTypographySettingsControl";
import { useReadWideQuickPanels } from "@/components/bible/ReadWideQuickPanels";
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

/** `/read` 圣经目录 — 零遮挡顶栏 + 直达搜索框 + 继续阅读书签条 + 双列典籍目录（对齐 iOS/Android CatalogView）。 */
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setLastRead(readLastReadPosition());
  }, []);

  const hasCatalog = catalogSections.length > 0;

  return (
    <div className="read-bible-home-root relative mx-auto flex w-full max-w-[420px] shrink-0 flex-col">
      {/* 顶栏：圣经 + 译本排版胶囊 + 书签/笔记 */}
      <header className="mb-3 flex items-center justify-between gap-2">
        <h1 className="ab-page-title">
          {t("pages.read.title")}
        </h1>
        <div className="flex items-center gap-2">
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

      {/* 搜索框（支持经文引用直达，如 约 3:16）：下方居中浮动，停在底部导航上方 */}
      {mounted
        ? createPortal(
            <div className="read-home-search-float">
        <div className="read-home-search-half">
      {isWideScreen ? (
        <button
          type="button"
          onClick={() => openPanel("search")}
          aria-label={pickCopy("搜索经文，或输入如 约 3:16 直达", "Search verses or jump e.g. John 3:16", locale)}
          className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.96] px-3.5 py-2.5 text-left text-[13.5px] text-[var(--ab-c-umber-500)] shadow-md transition hover:bg-[var(--ab-c-paper-50)] dark:border-ab-bark-700 dark:bg-ab-bark-800/90 dark:text-[var(--ab-c-sand-500)]"
        >
          <ShellMaterialIcon name="search" size={18} color="currentColor" />
          <span className="truncate">
            {pickCopy("搜索经文", "Search", locale)}
          </span>
        </button>
      ) : (
        <Link
          href="/read/search"
          aria-label={pickCopy("搜索经文，或输入如 约 3:16 直达", "Search verses or jump e.g. John 3:16", locale)}
          className="flex w-full items-center gap-2.5 rounded-2xl border border-[var(--ab-c-tan-200)] bg-ab-paper-50/[0.96] px-3.5 py-2.5 text-[13.5px] text-[var(--ab-c-umber-500)] no-underline shadow-md transition hover:bg-[var(--ab-c-paper-50)] dark:border-ab-bark-700 dark:bg-ab-bark-800/90 dark:text-[var(--ab-c-sand-500)]"
        >
          <ShellMaterialIcon name="search" size={18} color="currentColor" />
          <span className="truncate">
            {pickCopy("搜索经文", "Search", locale)}
          </span>
        </Link>
      )}
        </div>
        {lastRead ? (
          <Link
            href={`/read/${encodeURIComponent(lastRead.bookId)}/${lastRead.chapter}`}
            className="read-home-continue-half flex min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl border border-ab-amber-600/30 bg-ab-paper-50/[0.96] px-3.5 py-2.5 no-underline shadow-md transition hover:border-ab-amber-600/55 dark:border-ab-amber-300/30 dark:bg-ab-bark-850"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ab-accent)]" aria-hidden />
              <span className="truncate text-[13px] font-semibold text-ab-bark-700 dark:text-[var(--ab-c-cream-200)]">
                {locale === "en"
                  ? `Continue: ${lastRead.bookName} ${lastRead.chapter}`
                  : pickCopy(`继续：${lastRead.bookName} ${lastRead.chapter}`, "", locale)}
              </span>
            </div>
            <span className="shrink-0 text-[13px] font-semibold text-[var(--ab-c-amber-800)] dark:text-[var(--ab-c-amber-300)]">›</span>
          </Link>
        ) : null}
      </div>,
            document.body,
          )
        : null}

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
    </div>
  );
}
