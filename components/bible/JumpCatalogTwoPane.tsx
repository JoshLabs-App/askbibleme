"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BibleChapterPickerPanel } from "@/components/bible/BibleChapterPickerPanel";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type {
  ScriptureCanonCatalogBook,
  ScriptureCanonCatalogSection,
} from "@/lib/bible/read-scripture-canon-catalog";
import { scriptureBooks, testamentForBookNumber, type ScriptureTestament } from "@/lib/bible/scripture-books";

type Props = {
  sections: ScriptureCanonCatalogSection[];
  /** 当前正在读的书卷 / 章（右栏高亮用） */
  currentBookId: string;
  currentChapter: number;
  selectedBookId: string;
  onSelectBook: (book: ScriptureCanonCatalogBook) => void;
  onPickChapter: (bookId: string, chapter: number) => void;
};

const chaptersByBookId = new Map(scriptureBooks.map((b) => [b.bookId, b.chapters]));

function testamentOfSection(section: ScriptureCanonCatalogSection): ScriptureTestament {
  return testamentForBookNumber(section.books[0]?.bookNumber ?? 1);
}

/**
 * 手机跳章目录（D-285，O-52 方案 B）：顶部旧约 / 新约切换，左栏按正典十段列书卷，右栏是所选书卷的章号。
 * 书卷与章同屏，点书卷右栏就地换章，不再分两层。宽屏仍用 JumpCatalogWideGrid 三栏。
 */
export function JumpCatalogTwoPane({
  sections,
  currentBookId,
  currentChapter,
  selectedBookId,
  onSelectBook,
  onPickChapter,
}: Props) {
  const { t, locale } = useLocale();
  const selectedBook = useMemo(() => {
    for (const s of sections) {
      const b = s.books.find((x) => x.bookId === selectedBookId);
      if (b) return b;
    }
    return null;
  }, [sections, selectedBookId]);
  const [testament, setTestament] = useState<ScriptureTestament>(() =>
    testamentForBookNumber(selectedBook?.bookNumber ?? 1),
  );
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

  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  // 打开 / 切约时把选中书卷滚到左栏中间
  useEffect(() => {
    const el = leftRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    el?.scrollIntoView({ block: "center" });
  }, [testament]);

  // 换书卷时右栏回到顶部
  useEffect(() => {
    rightRef.current?.scrollTo({ top: 0 });
  }, [selectedBookId]);

  const switchTestament = (next: ScriptureTestament) => {
    if (next === testament) return;
    setTestament(next);
    if (!selectedBook || testamentForBookNumber(selectedBook.bookNumber) !== next) {
      const first = sections.find((s) => testamentOfSection(s) === next)?.books[0];
      if (first) onSelectBook(first);
    }
  };

  const total = chaptersByBookId.get(selectedBookId) ?? 0;

  return (
    <div className="read-jump-two-pane">
      <div className="read-jump-two-pane__seg" role="tablist">
        {(["old", "new"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={testament === key}
            className={testament === key ? "is-on" : undefined}
            onClick={() => switchTestament(key)}
          >
            {t(key === "old" ? "pages.read.chapterJumpOldTestament" : "pages.read.chapterJumpNewTestament")}
            <span className="read-jump-two-pane__count">{counts[key]}</span>
          </button>
        ))}
      </div>

      <div className="read-jump-two-pane__body">
        <div ref={leftRef} className="read-jump-two-pane__books">
          {visibleSections.map((section) => (
            <div key={section.sectionId}>
              <p className="read-jump-two-pane__section">{section.title}</p>
              {section.books.map((book) => {
                const on = book.bookId === selectedBookId;
                return (
                  <button
                    key={book.bookId}
                    type="button"
                    aria-current={on ? "true" : undefined}
                    className={[
                      "read-jump-two-pane__book",
                      on ? "is-on" : "",
                      book.bookId === currentBookId ? "is-reading" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => onSelectBook(book)}
                  >
                    {book.bookName}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div ref={rightRef} className="read-jump-two-pane__chapters">
          {selectedBook ? (
            <>
              <div className="read-jump-two-pane__book-title">
                <strong>{selectedBook.bookName}</strong>
                <span>{locale === "en" ? `${total} chapters` : `共 ${total} 章`}</span>
              </div>
              <BibleChapterPickerPanel
                bookId={selectedBook.bookId}
                bookName={selectedBook.bookName}
                activeChapter={selectedBook.bookId === currentBookId ? currentChapter : undefined}
                onPickChapter={(ch) => onPickChapter(selectedBook.bookId, ch)}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
