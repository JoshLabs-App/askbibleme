"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ReadChapterInfoEditionBlock } from "@/components/bible/ReadChapterInfoEditionBlock";
import { ShellMaterialCommunityIcon } from "@/components/shell/ShellMaterialCommunityIcon";
import { useReadChapterSpreadLayout } from "@/hooks/useReadChapterSpreadLayout";
import type { InfoEditionReaderVariant } from "@/lib/bible/info-edition-v1-publish";
import type { InfoEditionV1PublishedChapter } from "@/lib/bible/info-edition-v1-published-types";

const INFO_EDITION_V1_EN_ROLE_ID = "info_edition_v1_en";
const INFO_EDITION_GUIDE_V2_EN_ROLE_ID = "role_guide_v2_en";

/** 章末两卡只用图标，不放插画（JOSHUA 2026-12-01「这2个图我们APP已经没有用了」，与原生版主题图标卡对齐） */
const DISCOVER_ICON = "compass-outline";
const CONSULT_ICON = "bookshelf";

type Props = {
  bookId: string;
  chapter: number;
  initialInfoPublished?: InfoEditionV1PublishedChapter | null;
  initialGuidePublished?: InfoEditionV1PublishedChapter | null;
  infoRoleId?: string | null;
  guideRoleId?: string | null;
  prevChapterHref?: string | null;
  nextChapterHref?: string | null;
};

type SpreadEditionBlockProps = {
  label: string;
  variant: InfoEditionReaderVariant;
  roleId: string | null;
  initialPublished: InfoEditionV1PublishedChapter | null;
  bookId: string;
  chapter: number;
  onBack?: () => void;
};

/** 与「查到 / 听到」同一版面：图标 + 名称 + 副标题的卡头，正文默认只露前面一部分，点「展开更多」看全文 */
function EditionCard({
  side,
  icon,
  tag,
  title,
  sub,
  children,
}: {
  side: "guide" | "info";
  icon: string;
  tag: string;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  const [expanded, setExpanded] = useState(false);
  const label =
    locale === "en" ? (expanded ? "Show less" : "Show more") : expanded ? "收起" : "展开更多";
  return (
    <div className="read-companion-card read-chapter-edition-card" data-companion-module={side}>
      <div className="read-companion-app-head">
        <span className="read-chapter-edition-card-icon" aria-hidden>
          <ShellMaterialCommunityIcon name={icon} size={24} />
        </span>
        <span className="read-companion-app-text">
          <span className="read-companion-app-name">
            {title}
            <em>{tag}</em>
          </span>
          <span className="read-companion-app-sub">{sub}</span>
        </span>
      </div>
      <div
        className={[
          "read-chapter-post-reading-editions-collapsible",
          expanded ? "" : "read-chapter-post-reading-editions-collapsible--clamped",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </div>
      <div className="read-companion-card-foot">
        <button
          type="button"
          className="read-companion-expand-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{label}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d={expanded ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"}
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

function SpreadEditionBlock({
  label,
  variant,
  roleId,
  initialPublished,
  bookId,
  chapter,
  onBack,
}: SpreadEditionBlockProps) {
  return (
    <section className="read-chapter-post-reading-editions-spread-section" aria-label={label}>
      <header className="read-chapter-post-reading-editions-spread-section-header">
        <p className="read-chapter-post-reading-editions-spread-section-label">{label}</p>
      </header>
      <ReadChapterInfoEditionBlock
        key={`${variant}-${bookId}-${chapter}-${roleId ?? "default"}`}
        variant={variant}
        bookId={bookId}
        chapter={chapter}
        roleId={roleId}
        isActive
        initialPublished={initialPublished}
        onBack={onBack}
      />
    </section>
  );
}

export function ReadChapterPostReadingEditions({
  bookId,
  chapter,
  initialInfoPublished = null,
  initialGuidePublished = null,
  infoRoleId = null,
  guideRoleId = null,
  prevChapterHref = null,
  nextChapterHref = null,
}: Props) {
  const { t, locale } = useLocale();
  const isSpread = useReadChapterSpreadLayout();
  const backToTop = () => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const normalizedInfoRoleId = infoRoleId?.trim() || null;
  const normalizedGuideRoleId = guideRoleId?.trim() || null;
  const effectiveInfoRoleId =
    locale === "en" ? INFO_EDITION_V1_EN_ROLE_ID : normalizedInfoRoleId;
  const effectiveGuideRoleId =
    locale === "en" ? INFO_EDITION_GUIDE_V2_EN_ROLE_ID : normalizedGuideRoleId;

  return (
    <section
      className={[
        "read-chapter-post-reading-editions",
        isSpread ? "read-chapter-post-reading-editions--spread" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={t("pages.read.postReadingEditionsAriaLabel")}
    >
      <header
        className={[
          "read-chapter-post-reading-editions-heading",
          isSpread ? "read-chapter-post-reading-editions-heading--spread" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <h2 className="read-chapter-post-reading-editions-heading-text">
          {t("pages.read.postReadingEditionsHeading")}
        </h2>
        <div className="read-chapter-post-reading-editions-heading-rule" aria-hidden>
          <span className="read-chapter-post-reading-editions-heading-rule-line" />
        </div>
      </header>

      <div className="read-chapter-post-reading-editions-panels">
        {isSpread ? (
          <div className="read-chapter-post-reading-editions-spread-parts">
            <SpreadEditionBlock
              label={t("pages.read.postReadingEditionGuideTitle")}
              variant="guide"
              roleId={effectiveGuideRoleId}
              initialPublished={initialGuidePublished}
              bookId={bookId}
              chapter={chapter}
            />
            <SpreadEditionBlock
              label={t("pages.read.postReadingEditionInfoTitle")}
              variant="info"
              roleId={effectiveInfoRoleId}
              initialPublished={initialInfoPublished}
              bookId={bookId}
              chapter={chapter}
            />
          </div>
        ) : (
          <>
            <EditionCard
              side="guide"
              icon={DISCOVER_ICON}
              tag={t("pages.read.postReadingEditionGuideTag")}
              title={t("pages.read.postReadingEditionGuideTitle")}
              sub={t("pages.read.postReadingEditionGuideBlurb")}
            >
              <ReadChapterInfoEditionBlock
                key={`guide-${bookId}-${chapter}-${effectiveGuideRoleId ?? "default"}`}
                variant="guide"
                bookId={bookId}
                chapter={chapter}
                roleId={effectiveGuideRoleId}
                isActive
                initialPublished={initialGuidePublished}
              />
            </EditionCard>
            <EditionCard
              side="info"
              icon={CONSULT_ICON}
              tag={t("pages.read.postReadingEditionInfoTag")}
              title={t("pages.read.postReadingEditionInfoTitle")}
              sub={t("pages.read.postReadingEditionInfoBlurb")}
            >
              <ReadChapterInfoEditionBlock
                key={`info-${bookId}-${chapter}-${effectiveInfoRoleId ?? "default"}`}
                variant="info"
                bookId={bookId}
                chapter={chapter}
                roleId={effectiveInfoRoleId}
                isActive
                initialPublished={initialInfoPublished}
              />
            </EditionCard>
          </>
        )}
      </div>
      {!isSpread ? (
        <div className="read-chapter-post-reading-bottom-actions" aria-label={t("pages.read.chapterEndNavAria")}>
          <div className="read-chapter-post-reading-bottom-actions-side">
            {prevChapterHref ? (
              <Link href={prevChapterHref} className="read-chapter-post-reading-bottom-nav">
                <span aria-hidden>‹</span>
                <span>{t("pages.read.chapterEndNavPrev")}</span>
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            onClick={backToTop}
            className="read-chapter-post-reading-back-top"
            aria-label={t("pages.read.postReadingBackToTop")}
          >
            {t("pages.read.postReadingBackToTop")}
          </button>
          <div className="read-chapter-post-reading-bottom-actions-side read-chapter-post-reading-bottom-actions-side--right">
            {nextChapterHref ? (
              <Link href={nextChapterHref} className="read-chapter-post-reading-bottom-nav">
                <span>{t("pages.read.chapterEndNavNext")}</span>
                <span aria-hidden>›</span>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
