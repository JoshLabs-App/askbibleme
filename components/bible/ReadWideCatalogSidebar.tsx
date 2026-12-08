"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BibleChapterPickerPanel } from "@/components/bible/BibleChapterPickerPanel";
import { useReadWideShell } from "@/components/bible/ReadWideQuickPanels";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getScriptureCanonCatalogSectionsClient } from "@/lib/bible/scripture-canon-catalog-client";
import type { ScriptureCanonCatalogSection } from "@/lib/bible/read-scripture-canon-catalog";
import {
  scriptureBooks,
  testamentForBookNumber,
  type ScriptureTestament,
} from "@/lib/bible/scripture-books";
import { canonSectionTheme } from "@/lib/read/canon-section-theme";

type Props = {
  bookId: string;
  chapter: number;
};

const chaptersByBookId = new Map(scriptureBooks.map((b) => [b.bookId, b.chapters]));

function testamentOfSection(section: ScriptureCanonCatalogSection): ScriptureTestament {
  return testamentForBookNumber(section.books[0]?.bookNumber ?? 1);
}

function IconClose() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconChevronRightSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ReadWideCatalogSidebar({ bookId, chapter }: Props) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const { leftCatalogOpen, setLeftCatalogOpen } = useReadWideShell();
  const sections = useMemo(() => getScriptureCanonCatalogSectionsClient(locale), [locale]);
  const currentBookNumber = useMemo(
    () => scriptureBooks.find((b) => b.bookId === bookId)?.bookNumber ?? 1,
    [bookId],
  );
  const [testament, setTestament] = useState<ScriptureTestament>(() =>
    testamentForBookNumber(currentBookNumber),
  );
  const [expandedBookId, setExpandedBookId] = useState<string>(bookId);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTestament(testamentForBookNumber(currentBookNumber));
    setExpandedBookId(bookId);
  }, [bookId, currentBookNumber]);

  useEffect(() => {
    if (!leftCatalogOpen) return;
    const raf = requestAnimationFrame(() => {
      const target = scrollRef.current?.querySelector<HTMLElement>('[data-current-book="true"]');
      target?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [leftCatalogOpen, testament]);

  const visibleSections = useMemo(
    () => sections.filter((s) => testamentOfSection(s) === testament),
    [sections, testament],
  );

  const counts = useMemo(() => {
    let old = 0;
    let nw = 0;
    for (const s of sections) {
      if (testamentOfSection(s) === "old") old += s.books.length;
      else nw += s.books.length;
    }
    return { old, new: nw };
  }, [sections]);

  if (!leftCatalogOpen) return null;

  const title =
    locale === "en" ? "Contents" : locale === "zh-TW" ? "聖經目錄" : "圣经目录";

  const onPickChapter = (nextBookId: string, nextChapter: number) => {
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setLeftCatalogOpen(false);
    }
    router.push(`/read/${encodeURIComponent(nextBookId)}/${nextChapter}`);
  };

  return (
    <>
      <div
        className="read-wide-sidebar-backdrop"
        aria-hidden="true"
        onClick={() => setLeftCatalogOpen(false)}
      />
      <aside
        id="read-wide-catalog-sidebar"
        className="read-wide-sidebar read-wide-sidebar--left"
        aria-label={title}
      >
        <header className="read-wide-sidebar-header">
          <h2 className="read-wide-sidebar-title">{title}</h2>
          <button
            type="button"
            className="read-wide-sidebar-close"
            aria-label={t("pages.read.chapterJumpClose")}
            onClick={() => setLeftCatalogOpen(false)}
          >
            <IconClose />
          </button>
        </header>

        <div className="read-wide-sidebar-subbar">
          <div className="read-wide-seg" role="tablist" aria-label={title}>
            {(["old", "new"] as const).map((key) => {
              const active = testament === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={["read-wide-seg-btn", active ? "is-active" : ""].filter(Boolean).join(" ")}
                  onClick={() => setTestament(key)}
                >
                  <span>
                    {t(
                      key === "old"
                        ? "pages.read.chapterJumpOldTestament"
                        : "pages.read.chapterJumpNewTestament",
                    )}
                  </span>
                  <span className="read-wide-seg-count">{counts[key]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div ref={scrollRef} className="read-wide-sidebar-scroll read-wide-catalog-scroll">
          {visibleSections.map((section) => {
            const theme = canonSectionTheme(section.sectionId, testament);
            return (
              <section key={section.sectionId} className="read-wide-catalog-section">
                <h3 className="read-wide-catalog-section-title" style={{ color: theme.accent }}>
                  {section.title}
                </h3>
                <div className="read-wide-catalog-books">
                  {section.books.map((book) => {
                    const isReadingBook = book.bookId === bookId;
                    const isExpanded = expandedBookId === book.bookId;
                    const totalChapters = chaptersByBookId.get(book.bookId) ?? 0;
                    return (
                      <div
                        key={book.bookId}
                        className="read-wide-catalog-book-group"
                        data-current-book={isReadingBook ? "true" : undefined}
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          className={[
                            "read-wide-catalog-book-btn",
                            isReadingBook ? "is-reading" : "",
                            isExpanded ? "is-expanded" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() =>
                            setExpandedBookId((prev) => (prev === book.bookId ? "" : book.bookId))
                          }
                        >
                          <span className="read-wide-catalog-book-num tabular-nums">
                            {String(book.bookNumber).padStart(2, "0")}
                          </span>
                          <span className="read-wide-catalog-book-name">{book.bookName}</span>
                          <span className="read-wide-catalog-book-meta tabular-nums">
                            {totalChapters}
                          </span>
                          <span className="read-wide-catalog-book-chevron" aria-hidden>
                            <IconChevronRightSmall />
                          </span>
                        </button>
                        {isExpanded ? (
                          <div className="read-wide-catalog-chapters">
                            <BibleChapterPickerPanel
                              bookId={book.bookId}
                              bookName={book.bookName}
                              activeChapter={isReadingBook ? chapter : undefined}
                              onPickChapter={(ch) => onPickChapter(book.bookId, ch)}
                            />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </aside>
    </>
  );
}
