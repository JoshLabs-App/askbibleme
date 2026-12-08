"use client";

import { useState } from "react";
import { ReadChapterInfoEditionBlock } from "@/components/bible/ReadChapterInfoEditionBlock";
import { SfChevronVerticalIcon } from "@/components/bible/ReadChapterCompanion-parts";
import { useLocale } from "@/components/i18n/LocaleProvider";

const INFO_EDITION_V1_EN_ROLE_ID = "info_edition_v1_en";
const INFO_EDITION_GUIDE_V2_EN_ROLE_ID = "role_guide_v2_en";

function IconCompass() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <path d="m14.8 9.2-2 4.8-4.8 2 2-4.8 4.8-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function IconNotesBook() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16H7a2.5 2.5 0 0 0-2.5 2.5V5.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M7 19h11.5M9 7.5h6M9 11h4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

type Props = {
  side: "guide" | "info";
  bookId: string;
  chapter: number;
  defaultExpanded?: boolean;
  /** 宽屏伴读栏：始终全文展开，不显示「展开 / 收起」 */
  fullyExpanded?: boolean;
};

/** 伴读轻模块内的「发现 / 讲解」卡片：与「查到 / 听到 / 看到」统一卡片外形与展开交互 */
export function CompanionEditionCard({
  side,
  bookId,
  chapter,
  defaultExpanded = false,
  fullyExpanded = false,
}: Props) {
  const { t, locale } = useLocale();
  const [expandedState, setExpanded] = useState(defaultExpanded);
  const expanded = fullyExpanded || expandedState;

  const isGuide = side === "guide";
  const roleId =
    locale === "en"
      ? isGuide
        ? INFO_EDITION_GUIDE_V2_EN_ROLE_ID
        : INFO_EDITION_V1_EN_ROLE_ID
      : null;

  const title = isGuide
    ? locale === "en"
      ? "Discover"
      : locale === "zh-TW"
        ? "發現"
        : "发现"
    : locale === "en"
      ? "Notes"
      : locale === "zh-TW"
        ? "講解"
        : "讲解";

  const tag = isGuide
    ? t("pages.read.postReadingEditionGuideTag")
    : t("pages.read.postReadingEditionInfoTag");

  const sub = isGuide
    ? t("pages.read.postReadingEditionGuideBlurb")
    : t("pages.read.postReadingEditionInfoBlurb");

  const toggleLabel =
    locale === "en" ? (expanded ? "Show less" : "Show more") : expanded ? "收起" : "展开更多";

  return (
    <div className="read-companion-card read-chapter-edition-card" data-companion-module={side}>
      <div className="read-companion-app-head">
        <span className="read-chapter-edition-card-icon" aria-hidden>
          {isGuide ? <IconCompass /> : <IconNotesBook />}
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
        <ReadChapterInfoEditionBlock
          key={`${side}-${bookId}-${chapter}-${roleId ?? "default"}`}
          variant={side}
          bookId={bookId}
          chapter={chapter}
          roleId={roleId}
          isActive
        />
      </div>
      {fullyExpanded ? null : (
        <div className="read-companion-card-foot">
          <button
            type="button"
            className="read-companion-expand-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span>{toggleLabel}</span>
            <SfChevronVerticalIcon up={expanded} />
          </button>
        </div>
      )}
    </div>
  );
}
