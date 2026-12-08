"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ReadBibleTypographySettingsControl } from "@/components/bible/ReadBibleTypographySettingsControl";
import { useReadWideShell } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { ShellMaterialIcon } from "@/components/shell/ShellMaterialIcon";
import { formatReadChapterTitleChapterSuffix } from "@/lib/read/read-chapter-format";
import { readPlanPlayHref } from "@/lib/read/read-plan-play-route";
import { shellTabMaterialIcon } from "@/lib/shell/shell-chrome-icons";
import { WEB_APP_HOME_PATH } from "@/lib/web-app-home-path";

type Props = {
  bookId: string;
  bookName: string;
  chapter: number;
  onScrollTop?: () => void;
};

function IconBack() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M14.5 5 8.5 12l6 7" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconGridNav() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function IconChevronDown() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSidebarRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M15 4.5v15" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function isAskBibleEmbedHost(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (document.documentElement.getAttribute("data-embed-host") === "1") return true;
    const embed = new URLSearchParams(window.location.search).get("embed")?.trim().toLowerCase() ?? "";
    if (embed === "1" || embed === "true") return true;
    if (window.sessionStorage.getItem("askbible_embed_host") === "1") return true;
  } catch {
    // 忽略 storage 受限时的异常
  }
  return false;
}

export function ReadWideHeader({ bookId, bookName, chapter, onScrollTop }: Props) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const {
    leftCatalogOpen,
    toggleLeftCatalog,
    rightPanel,
    chapterScrolled,
    openPanel,
    toggleStudyInspector,
  } = useReadWideShell();
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const navMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!navMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (navMenuRef.current && !navMenuRef.current.contains(e.target as Node)) {
        setNavMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [navMenuOpen]);

  const studyOpen = rightPanel === "companion" || rightPanel === "xref";
  const searchOpen = rightPanel === "search";
  const favoritesOpen = rightPanel === "favorites";

  const chapterSuffix = formatReadChapterTitleChapterSuffix(chapter, locale);
  const navLinks = [
    { key: "home", href: WEB_APP_HOME_PATH, label: locale === "en" ? "Home" : locale === "zh-TW" ? "首頁" : "首页", icon: shellTabMaterialIcon("home") },
    { key: "panorama", href: "/panorama", label: locale === "en" ? "Atlas" : locale === "zh-TW" ? "地圖" : "地图", icon: shellTabMaterialIcon("panorama") },
    { key: "today", href: readPlanPlayHref(), label: locale === "en" ? "Today" : "今日", icon: shellTabMaterialIcon("today") },
    { key: "read", href: "/read", label: locale === "en" ? "Bible" : locale === "zh-TW" ? "聖經" : "圣经", icon: shellTabMaterialIcon("read") },
    { key: "explore", href: "/explore", label: locale === "en" ? "Explore" : "探索", icon: shellTabMaterialIcon("explore") },
  ];

  const studyLabel =
    locale === "en" ? "Companion" : locale === "zh-TW" ? "伴讀" : "伴读";
  const navAria =
    locale === "en" ? "Site navigation" : locale === "zh-TW" ? "站內導航" : "站内导航";

  return (
    <header
      className={[
        "read-wide-header",
        chapterScrolled ? "read-wide-header--scrolled" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-book-id={bookId}
    >
      <div className="read-wide-header-group read-wide-header-group--left">
        <button
          type="button"
          className="read-wide-icon-btn"
          aria-label={t("pages.read.chapterChromeBack")}
          onClick={() => {
            if (isAskBibleEmbedHost()) {
              try {
                if (window.parent !== window) {
                  window.parent.postMessage({ type: "askbible:embed-back" }, "*");
                  return;
                }
              } catch {
                // ignore cross-origin postMessage errors
              }
              router.replace("/read");
              return;
            }
            if (typeof window !== "undefined" && window.history.length > 1) router.back();
            else router.push("/read");
          }}
        >
          <IconBack />
        </button>

        <div className="relative" ref={navMenuRef}>
          <button
            type="button"
            className="read-wide-icon-btn"
            aria-label={navAria}
            aria-expanded={navMenuOpen}
            aria-haspopup="menu"
            data-active={navMenuOpen ? "true" : undefined}
            onClick={() => setNavMenuOpen((v) => !v)}
          >
            <IconGridNav />
          </button>
          {navMenuOpen ? (
            <nav className="read-wide-nav-popover parchment-control-sheet" aria-label={navAria} role="menu">
              {navLinks.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  role="menuitem"
                  className="read-wide-nav-popover-item no-underline hover:no-underline"
                  onClick={() => setNavMenuOpen(false)}
                >
                  <ShellMaterialIcon name={item.icon} size={18} color="currentColor" />
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <button
          type="button"
          className="read-wide-pill-btn"
          aria-expanded={leftCatalogOpen}
          aria-controls="read-wide-catalog-sidebar"
          data-active={leftCatalogOpen ? "true" : undefined}
          onClick={toggleLeftCatalog}
        >
          <ShellMaterialIcon name="menu-book" size={16} color="currentColor" />
          <span className="truncate">
            {bookName} {chapter}
          </span>
          <IconChevronDown />
        </button>
      </div>

      <div className="read-wide-header-center">
        <button
          type="button"
          className="read-wide-header-title-btn"
          onClick={onScrollTop}
          tabIndex={chapterScrolled ? 0 : -1}
          aria-hidden={!chapterScrolled}
        >
          {bookName} {chapterSuffix}
        </button>
      </div>

      <div className="read-wide-header-group read-wide-header-group--right">
        <button
          type="button"
          className="read-wide-icon-btn"
          aria-label={t("pages.read.chapterChromeSearch")}
          aria-pressed={searchOpen}
          data-active={searchOpen ? "true" : undefined}
          onClick={() => openPanel("search")}
        >
          <ShellMaterialIcon name="search" size={18} color="currentColor" />
        </button>

        <button
          type="button"
          className="read-wide-icon-btn"
          aria-label={t("pages.read.chapterChromeFavorites")}
          aria-pressed={favoritesOpen}
          data-active={favoritesOpen ? "true" : undefined}
          onClick={() => openPanel("favorites")}
        >
          <ShellMaterialIcon name="bookmark-border" size={18} color="currentColor" />
        </button>

        <button
          type="button"
          className="read-wide-pill-btn"
          aria-pressed={studyOpen}
          aria-controls="read-wide-inspector-sidebar"
          data-active={studyOpen ? "true" : undefined}
          onClick={toggleStudyInspector}
        >
          <IconSidebarRight />
          <span>{studyLabel}</span>
        </button>

        <ReadBibleTypographySettingsControl triggerVariant="aaPill" />
      </div>
    </header>
  );
}
