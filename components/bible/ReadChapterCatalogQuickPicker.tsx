"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { BibleChapterPickerPanel } from "@/components/bible/BibleChapterPickerPanel";
import { JumpCatalogTwoPane } from "@/components/bible/JumpCatalogTwoPane";
import { JumpCatalogWideGrid } from "@/components/bible/JumpCatalogWideGrid";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { getScriptureCanonCatalogSectionsClient } from "@/lib/bible/scripture-canon-catalog-client";
import type { ScriptureCanonCatalogBook } from "@/lib/bible/read-scripture-canon-catalog";
import {
  getAppShellPortalRoot,
  isMobileModelActive,
  subscribeMobileModelChange,
} from "@/lib/shell/app-shell-portal-root";

type Props = {
  bookId: string;
  chapter: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: "books" | "chapters";
  /** 传入时就地切换章节而不跳转离开当前页面（如地图读经页） */
  onSelectChapter?: (bookId: string, chapter: number) => void;
  /** 抽屉顶部插槽（播放坞打开时放倍速 / 重复 / 地图字幕） */
  topSlot?: ReactNode;
};

/** 宽屏三栏：旧约 | 新约 | 章次（与 iPad 横屏目录一致） */
const JUMP_CATALOG_WIDE_MEDIA = "(min-width: 768px)";

function chapterHref(bookId: string, chapter: number) {
  return `/read/${encodeURIComponent(bookId)}/${chapter}`;
}

function bookNameFromSections(
  sections: ReturnType<typeof getScriptureCanonCatalogSectionsClient>,
  bookId: string,
): string | null {
  for (const section of sections) {
    const book = section.books.find((b) => b.bookId === bookId);
    if (book) return book.bookName;
  }
  return null;
}

function useJumpCatalogWideLayout(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(JUMP_CATALOG_WIDE_MEDIA);
    const sync = () => setWide(!isMobileModelActive() && mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const unsub = subscribeMobileModelChange(sync);
    return () => {
      mq.removeEventListener("change", sync);
      unsub();
    };
  }, []);
  return wide;
}

/** 章页底栏「读经」：正典十段双列目录 + 选章（对齐 iOS ReadChapterScreen jump sheet） */
export function ReadChapterCatalogQuickPicker({
  bookId,
  chapter,
  open,
  onOpenChange,
  onSelectChapter,
  topSlot,
}: Props) {
  const router = useRouter();
  const { t, locale } = useLocale();
  const sections = useMemo(() => getScriptureCanonCatalogSectionsClient(locale), [locale]);
  const isWideLayout = useJumpCatalogWideLayout();
  const [portalReady, setPortalReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [entered, setEntered] = useState(false);
  const [pickerBookId, setPickerBookId] = useState<string | null>(null);
  const [pickerBookName, setPickerBookName] = useState("");

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setPickerBookId(null);
      setPickerBookName("");
      return;
    }
    // 手机两栏（D-285）与宽屏三栏都是书卷 + 章同屏，打开即选中当前书卷
    setPickerBookId(bookId);
    setPickerBookName(bookNameFromSections(sections, bookId) ?? "");
  }, [open, bookId, sections]);

  useLayoutEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    setVisible(true);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setEntered(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setEntered(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const finishClose = useCallback(() => {
    setEntered(false);
  }, []);

  const onPanelTransitionEnd = useCallback(
    (e: React.TransitionEvent<HTMLDivElement>) => {
      if (e.propertyName !== "transform") return;
      if (!entered) {
        setVisible(false);
        onOpenChange(false);
      }
    },
    [entered, onOpenChange],
  );

  const navigateChapter = useCallback(
    (nextBookId: string, nextChapter: number) => {
      finishClose();
      if (onSelectChapter) {
        onSelectChapter(nextBookId, nextChapter);
        return;
      }
      router.push(chapterHref(nextBookId, nextChapter));
    },
    [finishClose, onSelectChapter, router],
  );

  const onJumpBookPress = useCallback((book: ScriptureCanonCatalogBook) => {
    setPickerBookId(book.bookId);
    setPickerBookName(book.bookName);
  }, []);

  const selectedBookId = pickerBookId ?? bookId;
  const selectedBookName =
    pickerBookName || bookNameFromSections(sections, selectedBookId) || t("pages.read.chapterJumpTitle");

  const headerTitle = t("pages.read.chapterJumpTitle");

  const onHeaderBack = useCallback(() => {
    finishClose();
    if (!onSelectChapter) {
      router.push("/read");
    }
  }, [finishClose, onSelectChapter, router]);

  const chapterColumn = selectedBookId ? (
    <BibleChapterPickerPanel
      bookId={selectedBookId}
      bookName={selectedBookName}
      activeChapter={selectedBookId === bookId ? chapter : undefined}
      onPickChapter={(ch) => navigateChapter(selectedBookId, ch)}
    />
  ) : null;

  const portalTarget = portalReady ? getAppShellPortalRoot() ?? document.body : null;
  if (!portalTarget || !visible) return null;

  return createPortal(
    <div
      className={[
        "read-chapter-jump-root read-chapter-jump-root--catalog",
        entered ? "read-chapter-jump-root--open" : "",
        isWideLayout ? "read-chapter-jump-root--catalog-wide" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="presentation"
    >
      <button
        type="button"
        className="read-chapter-jump-backdrop"
        aria-label={t("pages.read.chapterJumpClose")}
        onClick={finishClose}
      />
      <div
        className={[
          "read-chapter-jump-panel read-chapter-jump-panel--catalog read-bible-typography",
          isWideLayout ? "read-chapter-jump-panel--catalog-wide" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="read-chapter-catalog-title"
        onTransitionEnd={onPanelTransitionEnd}
      >
        <header className="read-chapter-jump-header read-chapter-jump-header--catalog">
          <button
            type="button"
            className="read-chapter-jump-back"
            aria-label={t("pages.read.backToBibleHome")}
            onClick={onHeaderBack}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden>
              <path
                d="M14.5 6 9 12l5.5 6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <h2 id="read-chapter-catalog-title" className="read-chapter-jump-title">
            {headerTitle}
          </h2>
          <span className="read-chapter-jump-header-spacer" aria-hidden />
        </header>

        {topSlot}

        <div
          className={[
            "read-chapter-jump-catalog-scroll",
            isWideLayout ? "read-chapter-jump-catalog-scroll--wide" : "read-chapter-jump-catalog-scroll--two-pane",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {isWideLayout ? (
            <JumpCatalogWideGrid
              sections={sections}
              highlightedBookId={selectedBookId}
              onBookPress={onJumpBookPress}
              chapterColumn={
                <>
                  <p className="read-jump-catalog-chapters-heading">{selectedBookName}</p>
                  {chapterColumn}
                </>
              }
            />
          ) : (
            <JumpCatalogTwoPane
              sections={sections}
              currentBookId={bookId}
              currentChapter={chapter}
              selectedBookId={selectedBookId}
              onSelectBook={onJumpBookPress}
              onPickChapter={navigateChapter}
            />
          )}
        </div>

        <button type="button" className="read-chapter-jump-footer-close" onClick={finishClose}>
          {t("pages.read.chapterJumpClose")}
        </button>
      </div>
    </div>,
    portalTarget,
  );
}
