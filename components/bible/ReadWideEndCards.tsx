"use client";

import type { ReactNode } from "react";
import { useReadWideShell, type ReadWideStudyTab } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";

function IconChevronRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconCompass() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <path d="m14.8 9.2-2 4.8-4.8 2 2-4.8 4.8-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function IconNotesBook() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16H7a2.5 2.5 0 0 0-2.5 2.5V5.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M7 19h11.5M9 7.5h6M9 11h4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function IconHeadphones() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 13a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="3.5" y="13" width="4" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.75" />
      <rect x="16.5" y="13" width="4" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function ReadWideEndCards() {
  const { t, locale } = useLocale();
  const { rightPanel, openRightPanel } = useReadWideShell();

  const cards: {
    tab: ReadWideStudyTab;
    icon: ReactNode;
    title: string;
    blurb: string;
  }[] = [
    {
      tab: "guide",
      icon: <IconCompass />,
      title: t("pages.read.postReadingEditionGuideTitle"),
      blurb: t("pages.read.postReadingEditionGuideBlurb"),
    },
    {
      tab: "info",
      icon: <IconNotesBook />,
      title: t("pages.read.postReadingEditionInfoTitle"),
      blurb: t("pages.read.postReadingEditionInfoBlurb"),
    },
    {
      tab: "companion",
      icon: <IconHeadphones />,
      title: locale === "en" ? "Companion" : locale === "zh-TW" ? "伴讀 · 講道與地圖" : "伴读 · 讲道与地图",
      blurb:
        locale === "en"
          ? "Sermons, reflections, and 3D Holy Land atlas"
          : locale === "zh-TW"
            ? "聽講道、查經思考與 3D 聖地"
            : "听讲道、查经思考与 3D 圣地",
    },
  ];

  const openActionLabel =
    locale === "en" ? "Open panel" : locale === "zh-TW" ? "在右側展開" : "在右侧展开";
  const openedLabel =
    locale === "en" ? "Open" : locale === "zh-TW" ? "已展開" : "已展开";

  return (
    <section
      className="read-wide-end-cards"
      aria-label={t("pages.read.postReadingEditionsAriaLabel")}
    >
      <h2 className="read-wide-end-cards-heading">
        {t("pages.read.postReadingEditionsHeading")}
      </h2>
      <div className="read-wide-end-cards-grid">
        {cards.map((card) => {
          const active = rightPanel === card.tab;
          return (
            <button
              key={card.tab}
              type="button"
              className={["read-wide-end-card", active ? "is-active" : ""].filter(Boolean).join(" ")}
              aria-pressed={active}
              onClick={() => openRightPanel(card.tab)}
            >
              <div className="read-wide-end-card-head">
                <span className="read-wide-end-card-icon" aria-hidden>
                  {card.icon}
                </span>
                <span className="read-wide-end-card-title">{card.title}</span>
              </div>
              <p className="read-wide-end-card-blurb">{card.blurb}</p>
              <div className="read-wide-end-card-foot">
                <span>{active ? openedLabel : openActionLabel}</span>
                <IconChevronRight />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
